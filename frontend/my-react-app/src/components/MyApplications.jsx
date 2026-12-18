import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { campusImages } from '../data/campusImages';
import {
  getApplicationAccessPhone,
  getApplicationUserProfile,
  getMyApplications,
  isUsingLocalFallback,
  requestApplicationAccessCode,
  signOutApplicationAccess,
  verifyApplicationAccessCode,
} from '../services/api';
import { FaSearch, FaChevronRight, FaShieldAlt, FaSignOutAlt, FaWhatsapp } from 'react-icons/fa';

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
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const restoreAccess = async () => {
      try {
        const verifiedPhone = await getApplicationAccessPhone();
        const storedProfile = getApplicationUserProfile();
        if (!active) return;
        if (verifiedPhone) {
          setPhone(verifiedPhone);
          setFullName(storedProfile?.name || '');
          setAuthenticated(true);
          const records = await getMyApplications();
          if (active) setApplications(records);
        } else {
          setAuthenticated(false);
          setApplications([]);
          setPhone('');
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
    event.preventDefault();
    const cleanedName = fullName.trim();
    if (cleanedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const requestedPhone = await requestApplicationAccessCode(phone, cleanedName);
      setPhone(requestedPhone);
      setOtpRequested(true);
      setNotice(
        isUsingLocalFallback()
          ? `Local preview mode: enter any 4–6 digit WhatsApp OTP (e.g. 123456) to view applications for +91 ${requestedPhone}.`
          : `A WhatsApp verification code was sent to +91 ${requestedPhone}.`
      );
    } catch (err) {
      setError(err.message || 'Could not send WhatsApp OTP. Please try again.');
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
      await verifyApplicationAccessCode(phone, code, fullName.trim());
      setAuthenticated(true);
      setOtpRequested(false);
      setCode('');
      setApplications(await getMyApplications());
      setNotice('WhatsApp verified. Showing applications linked to your number.');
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
      setPhone('');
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
              Verify via WhatsApp OTP using your name and WhatsApp number to track review updates and print admission records.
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
            Checking verified WhatsApp session...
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
                    <FaShieldAlt aria-hidden="true" /> Private WhatsApp Access
                  </span>
                  <h2 className="text-lg font-extrabold text-white mt-0.5">
                    Track Your Admission Status
                  </h2>
                </div>
              </div>
              <div className="p-5 sm:p-6 space-y-2.5 text-xs sm:text-sm text-slate-200">
                <p>1. Enter your full name and the 10-digit WhatsApp number submitted on your form.</p>
                <p>2. Verify the one-time WhatsApp OTP to unlock all linked institution forms.</p>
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
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1.5">
                  <FaWhatsapp className="text-sm" aria-hidden="true" />
                  {otpRequested ? 'WhatsApp OTP — Step 2 of 2' : 'WhatsApp OTP — Step 1 of 2'}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#081b2f] mt-0.5">
                  {otpRequested ? 'Enter WhatsApp verification code' : 'Login with WhatsApp OTP'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {otpRequested
                    ? `We prepared a one-time WhatsApp code for +91 ${phone}.`
                    : 'Enter your full name and 10-digit WhatsApp number to view your submitted applications.'}
                </p>
              </div>

              {otpRequested ? (
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="application-otp" className="block text-xs font-bold text-[#081b2f]">
                      WhatsApp OTP Code
                    </label>
                    <input
                      id="application-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      placeholder="Enter 4–8 digit code"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-base font-mono tracking-widest text-[#081b2f]"
                      required
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={busy || code.length < 4}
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
                        setError('');
                        setNotice('');
                      }}
                      className="min-h-[46px] px-5 rounded-full border border-slate-200 text-xs sm:text-sm font-semibold text-[#081b2f]"
                    >
                      Change number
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
                    <label htmlFor="application-phone" className="block text-xs font-bold text-[#081b2f]">
                      WhatsApp Number
                    </label>
                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-[#0e3447] overflow-hidden">
                      <span className="px-4 h-12 flex items-center bg-slate-100 border-r border-slate-200 text-sm font-bold text-[#081b2f]">
                        +91
                      </span>
                      <input
                        id="application-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="10-digit WhatsApp number"
                        maxLength={10}
                        value={phone.replace(/\D/g, '').slice(-10)}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="flex-1 h-12 px-3.5 bg-transparent text-sm text-[#081b2f] focus:outline-none tabular-nums"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      fullName.trim().length < 2 ||
                      phone.replace(/\D/g, '').length !== 10
                    }
                    className="min-h-[46px] px-7 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <FaWhatsapp className="text-base" aria-hidden="true" />
                    {busy ? 'Sending OTP...' : 'Send WhatsApp OTP'}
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1.5">
                  <FaWhatsapp aria-hidden="true" /> Verified WhatsApp Session
                </p>
                <h2 className="text-lg font-extrabold text-[#081b2f] tabular-nums">
                  {fullName ? `${fullName} · ` : ''}Applications linked to +{phone.replace(/\D/g, '')}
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
                  No submitted applications were found for this verified mobile number yet.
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
