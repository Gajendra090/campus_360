import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  GraduationCap, 
  Mail, 
  ArrowRight, 
  ArrowLeft,
  Shield, 
  User,
  KeyRound,
  AlertCircle, 
  MapPin,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import sditCampusImg from '../assets/sdit-campus.jpg';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot Password state
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');

  // First-run institutional Admin bootstrap state (only active when 0 real Admins exist)
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [showSetupForm, setShowSetupForm] = useState(false);
  const [setupData, setSetupData] = useState({
    name: '',
    email: '',
    collegeId: '',
    password: '',
    confirmPassword: '',
  });

  const { login, setAuthenticatedUser } = useAuth();
  const navigate = useNavigate();

  // Role routing dictionary
  const roleRoutes = {
    admin: '/admin',
    hod: '/hod',
    faculty: '/faculty',
    student: '/student',
  };

  useEffect(() => {
    let active = true;
    axios
      .get('/api/auth/setup-status')
      .then((res) => {
        if (active && res.data?.success) {
          setNeedsAdminSetup(Boolean(res.data.needsSetup));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, password);
    setLoading(false);

    if (result.success) {
      const destination = roleRoutes[result.user.role] || '/login';
      navigate(destination);
    } else {
      setError(result.message);
    }
  };

  const handleFirstAdminSetup = async (e) => {
    e.preventDefault();
    setError('');

    if (setupData.password.length < 8) {
      setError('Admin password must be at least 8 characters long.');
      return;
    }
    if (setupData.password !== setupData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post('/api/auth/setup-admin', {
        name: setupData.name,
        email: setupData.email,
        collegeId: setupData.collegeId,
        password: setupData.password,
      });

      if (res.data?.success && res.data?.data) {
        const { token, ...userData } = res.data.data;
        setAuthenticatedUser(userData, token);
        navigate('/admin');
      } else {
        setError(res.data?.message || 'Failed to create Admin account.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create initial Admin account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotSuccess('');
    setLoading(true);

    try {
      const res = await axios.post('/api/auth/forgot-password', { email: forgotEmail });
      setForgotSuccess(
        res.data?.message ||
          'If an account with that email exists, a password reset link has been sent. The link expires in 15 minutes.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process password reset request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-900 font-sans selection:bg-indigo-500 selection:text-white">
      
      {/* =========================================================================
          LEFT SECTION (60% on desktop): Authentic SDIT Campus Entrance Photograph
          ========================================================================= */}
      <div className="relative w-full lg:w-[60%] min-h-[380px] lg:min-h-screen flex flex-col justify-between p-6 sm:p-10 lg:p-16 overflow-hidden">
        
        {/* Background Image: Authentic SDIT Entrance Photo */}
        <img
          src={sditCampusImg}
          alt="Shree Devi Institute of Technology (SDIT) Campus Entrance"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center transform scale-105 hover:scale-100 transition-transform duration-1000 ease-out"
        />

        {/* Sophisticated Dark Multi-Stop Overlay for Elegance & Text Contrast */}
        <div 
          className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-slate-900/40 backdrop-brightness-95" 
          aria-hidden="true"
        />
        <div 
          className="absolute inset-0 bg-gradient-to-r from-slate-950/70 via-transparent to-transparent hidden lg:block" 
          aria-hidden="true"
        />

        {/* Top Header / Badging */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-900/80 border border-white/15 backdrop-blur-md shadow-lg text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-200">
              VTU Affiliated • AICTE Approved
            </span>
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 text-xs text-amber-300/90 font-medium bg-amber-500/10 px-3 py-1 rounded-full border border-amber-400/20 backdrop-blur-md">
            <MapPin className="w-3.5 h-3.5" />
            <span>Kenjar, Mangalore</span>
          </div>
        </div>

        {/* Center / Hero Branding Section */}
        <div className="relative z-10 my-auto py-10 lg:py-0 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold uppercase tracking-widest mb-4 backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Official Academic Portal
          </div>

          <h2 className="text-sm sm:text-base font-bold tracking-[0.25em] text-amber-400 uppercase drop-shadow-md">
            SHREE DEVI INSTITUTE OF TECHNOLOGY
          </h2>

          <h1 className="mt-2 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight drop-shadow-lg">
            Campus<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-indigo-100">360</span>
          </h1>

          <p className="mt-4 text-xl sm:text-2xl font-medium text-slate-100 italic tracking-wide drop-shadow-md">
            "Your Campus, One Platform."
          </p>

          <p className="mt-3 text-sm text-slate-300/90 leading-relaxed max-w-xl hidden sm:block drop-shadow">
            Unified digital ecosystem powering academics, fee management, semester examinations, 
            faculty evaluations, and student records across all departments.
          </p>

          {/* Quick Institutional Highlights */}
          <div className="mt-6 flex flex-wrap gap-4 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 bg-black/40 px-3 py-1.5 rounded-lg border border-white/10 backdrop-blur-sm">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>VTU Examination Timetables & Results</span>
            </div>
            <div className="flex items-center gap-1.5 bg-black/40 px-3 py-1.5 rounded-lg border border-white/10 backdrop-blur-sm">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Autonomous Fee & Backlog Portal</span>
            </div>
          </div>
        </div>

        {/* Bottom Attribution */}
        <div className="relative z-10 text-xs text-slate-400/80 flex items-center justify-between border-t border-white/10 pt-4">
          <span>SDIT Mangalore • Engineering & Management Campus</span>
          <span className="hidden sm:inline">v2.4 Production</span>
        </div>
      </div>

      {/* =========================================================================
          RIGHT SECTION (40% on desktop): Clean White Login Card Container
          ========================================================================= */}
      <div className="w-full lg:w-[40%] bg-slate-50 flex flex-col justify-center items-center p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-200/80 p-8 sm:p-10">
          
          {/* Card Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-500/25 mb-3.5">
              {showSetupForm ? (
                <Shield className="w-8 h-8" />
              ) : showForgotForm ? (
                <KeyRound className="w-7 h-7" />
              ) : (
                <GraduationCap className="w-8 h-8" />
              )}
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              {showSetupForm
                ? 'Create First Admin Account'
                : showForgotForm
                ? 'Forgot Your Password?'
                : 'Sign In to Your Account'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {showSetupForm
                ? 'One-time institutional setup for your primary Campus360 Administrator'
                : showForgotForm
                ? 'Enter your registered institutional email to receive a 15-minute reset link'
                : 'Enter your official SDIT institutional credentials to proceed'}
            </p>
          </div>

          {/* Error Message Alert */}
          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {showForgotForm ? (
            <form className="space-y-4" onSubmit={handleForgotPasswordSubmit}>
              {forgotSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{forgotSuccess}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Registered Email Address
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="name@institution.edu"
                    className="block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 outline-none text-slate-900 placeholder:text-slate-400 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-md shadow-indigo-600/20 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 transition duration-150 cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? 'Sending Reset Link...' : 'Send Reset Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setForgotSuccess('');
                  setShowForgotForm(false);
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-slate-600 hover:text-indigo-600 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          ) : !showSetupForm ? (
            <form className="space-y-4" onSubmit={handleLoginSubmit}>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Institutional Email Address
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@institution.edu"
                    className="block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 outline-none text-slate-900 placeholder:text-slate-400 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Password
                  </label>
                </div>
                <PasswordInput
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="py-2.5 text-sm bg-slate-50/50 border border-slate-300 rounded-xl shadow-xs focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 outline-none text-slate-900 placeholder:text-slate-400 transition"
                />
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setForgotSuccess('');
                      setForgotEmail(email);
                      setShowForgotForm(true);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-md shadow-indigo-600/20 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition duration-150 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form className="space-y-3.5" onSubmit={handleFirstAdminSetup}>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Administrator Full Name *
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={setupData.name}
                    onChange={(e) => setSetupData({ ...setupData, name: e.target.value })}
                    placeholder="Principal / System Administrator"
                    className="block w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 outline-none text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Institutional Email *
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={setupData.email}
                    onChange={(e) => setSetupData({ ...setupData, email: e.target.value })}
                    placeholder="principal@institution.edu"
                    className="block w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 outline-none text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Employee ID
                </label>
                <input
                  type="text"
                  value={setupData.collegeId}
                  onChange={(e) => setSetupData({ ...setupData, collegeId: e.target.value })}
                  placeholder="e.g. ADM-001"
                  className="block w-full px-3.5 py-2 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 outline-none text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password (Min 8 characters) *
                </label>
                <PasswordInput
                  showLeftIcon={false}
                  required
                  minLength={8}
                  value={setupData.password}
                  onChange={(e) => setSetupData({ ...setupData, password: e.target.value })}
                  autoComplete="new-password"
                  className="py-2 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 outline-none text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password *
                </label>
                <PasswordInput
                  showLeftIcon={false}
                  required
                  minLength={8}
                  value={setupData.confirmPassword}
                  onChange={(e) => setSetupData({ ...setupData, confirmPassword: e.target.value })}
                  autoComplete="new-password"
                  className="py-2 text-sm bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-600 outline-none text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setShowSetupForm(false);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl shadow-md text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
                >
                  <Shield className="w-4 h-4" />
                  <span>{loading ? 'Creating...' : 'Create Admin Account'}</span>
                </button>
              </div>
            </form>
          )}

          {/* One-Time Initial Admin Setup Prompt (shown ONLY when zero real Admins exist) */}
          {needsAdminSetup && !showSetupForm && !showForgotForm && (
            <div className="mt-6 p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
              <p className="font-bold flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-indigo-600" />
                <span>Initial Institutional Setup Available</span>
              </p>
              <p className="text-indigo-700 mt-1 leading-relaxed">
                No institutional Administrator account has been configured yet. Create your primary Admin account to manage users and departments.
              </p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setShowSetupForm(true);
                }}
                className="mt-2.5 w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition cursor-pointer"
              >
                Create First Admin Account
              </button>
            </div>
          )}

          <div className="mt-6 pt-4 text-center border-t border-slate-100">
            <p className="text-[11px] text-slate-400">
              Campus360 Enterprise ERP • Shree Devi Education Trust
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
export default Login;
