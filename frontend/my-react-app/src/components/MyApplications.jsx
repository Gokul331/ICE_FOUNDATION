import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { campusImages } from '../data/campusImages';
import {
  getApplicationAccessEmail,
  getApplicationUserProfile,
  getMyApplications,
  isUsingLocalFallback,
  requestApplicationAccessCode,
  signOutApplicationAccess,
  verifyApplicationAccessCode,
} from '../services/api';
import { FaSearch, FaChevronRight, FaShieldAlt, FaSignOutAlt, FaEnvelope } from 'react-icons/fa';

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const statusLabel = (status) =>
  ({
    new: 'Submitted',
    contacted: 'In review',
    admitted: 'Admitted',
    rejected: 'Closed',
  })[String(status ?? '').toLowerCase()] ?? 'Submitted';

const statusTone = (status) => {
  switch (String(status ?? '').toLowerCase()) {
    case 'admitted':
      return 'text-emerald-700';
    case 'contacted':
      return 'text-amber-700';
    case 'rejected':
      return 'text-rose-700';
    default:
      return 'text-[#2459dc]';
  }
};

function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [fullName, setFullName] = useState(() => getApplicationUserProfile()?.name || '');
  const [email, setEmail] = useState(() => getApplicationUserProfile()?.email || '');
  const [code, setCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (!otpRequested || (otpSecondsLeft <= 0 && resendCooldown <= 0)) return undefined;
    const timer = setInterval(() => {
      setOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setResendCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpRequested, otpSecondsLeft, resendCooldown]);

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  useEffect(() => {
    let active = true;
    const restoreAccess = async () => {
      try {
        const verifiedEmail = await getApplicationAccessEmail();
        const storedProfile = getApplicationUserProfile();
        if (!active) return;
        if (verifiedEmail) {
          setEmail(verifiedEmail);
          setFullName(storedProfile?.name || '');
          setAuthenticated(true);
          const records = await getMyApplications();
          if (active) setApplications(records);
        } else {
          setAuthenticated(false);
          setApplications([]);
          setEmail('');
          setFullName('');
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load your applications.');
      } finally {
        if (active) setLoading(false);
      }
    };
    restoreAccess();
    window.scrollTo(0, 0);

    const handleAuthSync = () => {
      restoreAccess();
    };
    window.addEventListener('levelup-auth-changed', handleAuthSync);
    return () => {
      active = false;
      window.removeEventListener('levelup-auth-changed', handleAuthSync);
    };
  }, []);

  const handleRequestCode = async (event) => {
    if (event) event.preventDefault();
    const cleanedName = fullName.trim();
    if (!otpRequested && cleanedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await requestApplicationAccessCode(email, cleanedName);
      setEmail(result.email);
      if (result.fullName) setFullName(result.fullName);
      setCode('');
      setOtpRequested(true);
      setOtpSecondsLeft(result.expiresIn || 300);
      setResendCooldown(45);
      setNotice(
        isUsingLocalFallback()
          ? `Local preview mode: enter any 6-digit code (e.g. 123456) to view applications for ${result.email}.`
          : `A 6-digit OTP was sent from info@levelup-consultancy.org to ${result.email}. Valid for 5 minutes.`
      );
    } catch (err) {
      if (err.retryAfter) setResendCooldown(Number(err.retryAfter));
      setError(err.message || 'Could not send verification code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await verifyApplicationAccessCode(email, code, fullName.trim());
      setAuthenticated(true);
      setOtpRequested(false);
      setOtpSecondsLeft(0);
      setResendCooldown(0);
      setCode('');
      setApplications(await getMyApplications());
      setNotice('Email verified. Showing applications linked to your email address.');
    } catch (err) {
      setError(err.message || 'Could not verify the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setError('');
    try {
      await signOutApplicationAccess();
      setApplications([]);
      setFullName('');
      setEmail('');
      setCode('');
      setOtpRequested(false);
      setAuthenticated(false);
      setNotice('You have been signed out.');
    } catch (err) {
      setError(err.message || 'Could not sign out.');
    } finally {
      setBusy(false);
    }
  };

  const filteredApplications = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter((app) =>
      [app.application_id, app.college_name, app.course_name].some((val) =>
        String(val ?? '').toLowerCase().includes(query)
      )
    );
  }, [applications, searchTerm]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* Dark Sculpted Banner */}
        <section className="dark-sculpt-band rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--depth-lg)]">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
              Student Admission Portal
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              My <span className="text-amber-300">Applications</span>
            </h1>
            <p className="text-sm text-slate-200 max-w-2xl">
              Sign in with your email address using a one-time verification code to track review updates and print admission records.
            </p>
          </div>
          <Link
            to="/application-form"
            className="min-h-[44px] px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-xs sm:text-sm font-bold inline-flex items-center gap-2 self-start sm:self-auto shrink-0 transition-colors"
          >
            New Application <FaChevronRight className="text-[10px]" aria-hidden="true" />
          </Link>
        </section>

        {loading && !authenticated && (
          <div className="corner-frame-card p-6 text-sm font-medium text-slate-600" role="status">
            Checking verified email session...
          </div>
        )}

        {!authenticated && !loading && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-5 dark-sculpt-band rounded-3xl overflow-hidden text-white flex flex-col justify-between shadow-[var(--depth-md)]">
              <div className="relative h-44 sm:h-52">
                <SafeImage
                  src={campusImages.emblem}
                  alt="Secure admission record desk"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f] via-[#081b2f]/40 to-transparent" />
                <div className="absolute bottom-3.5 left-5 right-5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1.5">
                    <FaShieldAlt aria-hidden="true" /> Private Email Access
                  </span>
                  <h2 className="text-lg font-extrabold text-white mt-0.5">
                    Track Your Admission Status
                  </h2>
                </div>
              </div>
              <div className="p-5 sm:p-6 space-y-2.5 text-xs sm:text-sm text-slate-200">
                <p>1. Enter your full name and the email address submitted on your application form.</p>
                <p>2. Enter the 6-digit verification code sent to your inbox to unlock all linked applications.</p>
                <div className="pt-2">
                  <Link
                    to="/application-form"
                    className="inline-flex items-center gap-1.5 font-bold text-amber-300 hover:text-amber-200"
                  >
                    Haven&apos;t applied yet? Start a new form{' '}
                    <FaChevronRight className="text-[10px]" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 corner-frame-card p-6 sm:p-8 flex flex-col justify-center space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#2459dc] inline-flex items-center gap-1.5">
                  <FaEnvelope className="text-sm" aria-hidden="true" />
                  {otpRequested ? 'Email Login — Step 2 of 2' : 'Email Login — Step 1 of 2'}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#081b2f] mt-0.5">
                  {otpRequested ? 'Enter email verification code' : 'Login with Email'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {otpRequested
                    ? `We sent a 6-digit OTP from info@levelup-consultancy.org to ${email}. It expires in 5 minutes.`
                    : 'Only emails with a submitted application will receive a 5-minute OTP code from info@levelup-consultancy.org.'}
                </p>
              </div>

              {otpRequested ? (
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="application-otp" className="block text-xs font-bold text-[#081b2f]">
                        6-Digit OTP Code
                      </label>
                      <span
                        className={`text-[11px] font-bold tabular-nums ${
                          otpSecondsLeft > 0 ? 'text-amber-700' : 'text-rose-600'
                        }`}
                      >
                        {otpSecondsLeft > 0
                          ? `Expires in ${formatCountdown(otpSecondsLeft)}`
                          : 'OTP expired'}
                      </span>
                    </div>
                    <input
                      id="application-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="Enter 6-digit code"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-base font-mono tracking-widest text-[#081b2f]"
                      required
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={busy || code.length !== 6 || otpSecondsLeft === 0}
                      className="min-h-[46px] px-7 rounded-full bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white text-sm font-bold transition-colors"
                    >
                      {busy ? 'Verifying...' : 'Verify and continue'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setOtpRequested(false);
                        setCode('');
                        setOtpSecondsLeft(0);
                        setResendCooldown(0);
                        setError('');
                        setNotice('');
                      }}
                      className="min-h-[46px] px-5 rounded-full border border-slate-200 text-xs sm:text-sm font-semibold text-[#081b2f]"
                    >
                      Change email
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                    <span>Didn&apos;t receive the code from info@levelup-consultancy.org?</span>
                    <button
                      type="button"
                      disabled={busy || resendCooldown > 0}
                      onClick={() => handleRequestCode(null)}
                      className="font-bold text-[#2459dc] hover:underline disabled:text-slate-400 disabled:no-underline"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRequestCode} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="application-full-name" className="block text-xs font-bold text-[#081b2f]">
                      Full Name
                    </label>
                    <input
                      id="application-full-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0e3447] text-sm text-[#081b2f] focus:outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="application-email" className="block text-xs font-bold text-[#081b2f]">
                      Email Address
                    </label>
                    <input
                      id="application-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0e3447] text-sm text-[#081b2f] focus:outline-none"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      fullName.trim().length < 2 ||
                      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())
                    }
                    className="min-h-[46px] px-7 rounded-full bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <FaEnvelope className="text-sm text-amber-300" aria-hidden="true" />
                    {busy ? 'Sending Code...' : 'Send Verification Code'}
                  </button>
                </form>
              )}

              {error && (
                <p className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700" role="alert">
                  {error}
                </p>
              )}
              {notice && (
                <p className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs font-semibold text-[#081b2f]" role="status">
                  {notice}
                </p>
              )}
            </div>
          </section>
        )}

        {authenticated && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2459dc] inline-flex items-center gap-1.5">
                  <FaEnvelope aria-hidden="true" /> Verified Email Session
                </p>
                <h2 className="text-lg font-extrabold text-[#081b2f]">
                  {fullName ? `${fullName} · ` : ''}Applications linked to {email}
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={busy}
                  className="min-h-[42px] px-4 rounded-full border border-slate-200 text-xs font-semibold text-[#081b2f] inline-flex items-center gap-1.5"
                >
                  <FaSignOutAlt aria-hidden="true" /> Sign out
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs font-semibold text-[#081b2f]" role="status">
                {notice}
              </p>
            )}

            {applications.length === 0 ? (
              <div className="corner-frame-card p-8 text-center space-y-3">
                <h3 className="text-lg font-bold text-[#081b2f]">No applications found</h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  No submitted applications were found for this verified email address yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/colleges')}
                  className="min-h-[44px] px-6 rounded-full bg-[#0e3447] text-white text-sm font-bold"
                >
                  Browse Colleges
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-slate-600 tabular-nums">
                    Showing <strong className="text-[#081b2f]">{filteredApplications.length}</strong> of{' '}
                    <strong className="text-[#081b2f]">{applications.length}</strong> application
                    {applications.length === 1 ? '' : 's'}
                  </p>
                  <div className="relative w-full sm:w-72">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search college, course, or Ref ID..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs text-[#081b2f]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredApplications.map((app) => (
                    <article
                      key={app.application_id}
                      className="corner-frame-card p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-slate-500">
                            {app.application_id}
                          </span>
                          <span className={`font-extrabold ${statusTone(app.status)}`}>
                            {statusLabel(app.status)}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#081b2f] line-clamp-2">
                          {app.college_name || 'College not specified'}
                        </h3>
                        <p className="text-xs font-medium text-slate-700 line-clamp-1">
                          {app.course_name || 'Course not specified'}
                        </p>
                        <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between gap-2 tabular-nums">
                          <span>{formatDate(app.created_at)}</span>
                          <span className="truncate">
                            {[app.college_city, app.college_state].filter(Boolean).join(', ') ||
                              'Tamil Nadu'}
                          </span>
                        </div>
                      </div>

                      <Link
                        to={`/applications/${encodeURIComponent(app.application_id)}`}
                        className="min-h-[42px] rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        View Details <FaChevronRight className="text-[10px]" aria-hidden="true" />
                      </Link>
                    </article>
                  ))}
                </div>

                {filteredApplications.length === 0 && (
                  <p className="text-sm text-slate-500">No applications match your search.</p>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default MyApplications;
