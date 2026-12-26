import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaUser,
  FaEnvelope,
  FaClipboardList,
  FaChevronRight,
  FaSignOutAlt,
  FaTimes,
  FaFileAlt,
} from 'react-icons/fa';
import {
  getApplicationAccessEmail,
  getApplicationUserProfile,
  isUsingLocalFallback,
  requestApplicationAccessCode,
  signOutApplicationAccess,
  verifyApplicationAccessCode,
} from '../services/api';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/colleges', label: 'Colleges' },
  { to: '/courses', label: 'Courses' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

function BrandCrest({ className = 'h-10 sm:h-12' }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap shrink-0">
      <img
        src="/levelup-logo-horizontal.png"
        alt="LevelUp Consultancy"
        width="520"
        height="205"
        decoding="async"
        fetchPriority="high"
        className={`${className} w-auto max-w-none shrink-0 object-contain select-none`}
      />
    </span>
  );
}

const getInitials = (name) => {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [authEmail, setAuthEmail] = useState(null);
  const [profileName, setProfileName] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileHovered, setProfileHovered] = useState(false);

  // Email OTP modal state
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (!otpStep || (otpSecondsLeft <= 0 && resendCooldown <= 0)) return undefined;
    const timer = setInterval(() => {
      setOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setResendCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpStep, otpSecondsLeft, resendCooldown]);

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const profileContainerRef = useRef(null);
  const location = useLocation();

  const syncAuthProfile = useCallback(async () => {
    try {
      const verifiedEmail = await getApplicationAccessEmail();
      const storedProfile = getApplicationUserProfile();
      if (verifiedEmail) {
        setAuthEmail(verifiedEmail);
        setProfileName(storedProfile?.name || '');
      } else {
        setAuthEmail(null);
        setProfileName('');
      }
    } catch {
      setAuthEmail(null);
      setProfileName('');
    }
  }, []);

  useEffect(() => {
    syncAuthProfile();
    const handleAuthSync = () => {
      syncAuthProfile();
    };
    window.addEventListener('levelup-auth-changed', handleAuthSync);
    window.addEventListener('storage', handleAuthSync);
    return () => {
      window.removeEventListener('levelup-auth-changed', handleAuthSync);
      window.removeEventListener('storage', handleAuthSync);
    };
  }, [syncAuthProfile]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen || loginModalOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen, loginModalOpen]);

  useEffect(() => {
    if (!profileMenuOpen && !loginModalOpen) return undefined;
    const handleClickOutside = (event) => {
      if (
        profileMenuOpen &&
        profileContainerRef.current &&
        !profileContainerRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        setLoginModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen, loginModalOpen]);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const openLoginModal = () => {
    setProfileMenuOpen(false);
    setMobileOpen(false);
    setLoginError('');
    setLoginNotice('');
    setOtpStep(false);
    setLoginOtp('');
    setOtpSecondsLeft(0);
    setResendCooldown(0);
    setLoginModalOpen(true);
  };

  const handleRequestOtp = async (event) => {
    if (event) event.preventDefault();
    const cleanedName = loginName.trim();
    if (!otpStep && cleanedName.length < 2) {
      setLoginError('Please enter your full name.');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    setLoginNotice('');
    try {
      const result = await requestApplicationAccessCode(loginEmail, cleanedName);
      setLoginEmail(result.email);
      if (result.fullName) setLoginName(result.fullName);
      setLoginOtp('');
      setOtpStep(true);
      setOtpSecondsLeft(result.expiresIn || 300);
      setResendCooldown(45);
      setLoginNotice(
        isUsingLocalFallback()
          ? `Preview mode: enter any 6-digit code (e.g. 123456) for ${result.email}.`
          : `A 6-digit OTP was sent from info@levelup-consultancy.org to ${result.email}. Valid for 5 minutes.`
      );
    } catch (err) {
      if (err.retryAfter) setResendCooldown(Number(err.retryAfter));
      setLoginError(err.message || 'Could not send verification code. Please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError('');
    setLoginNotice('');
    try {
      await verifyApplicationAccessCode(loginEmail, loginOtp, loginName.trim());
      await syncAuthProfile();
      setLoginModalOpen(false);
      setOtpStep(false);
      setLoginOtp('');
      setOtpSecondsLeft(0);
      setResendCooldown(0);
    } catch (err) {
      setLoginError(err.message || 'Could not verify code. Please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await signOutApplicationAccess();
    setAuthEmail(null);
    setProfileName('');
  };

  const isLoggedIn = Boolean(authEmail);
  const initials = getInitials(profileName);
  const hoverLabel = isLoggedIn
    ? profileName || authEmail
    : 'Profile & Applications';

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-200 bg-[#081b2f]/95 backdrop-blur-md text-white border-b border-white/10 ${
          scrolled ? 'shadow-[0_12px_30px_-10px_rgba(8,27,47,0.65)]' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Official Brand Logo (hide square icon on mobile) */}
          <Link to="/" className="inline-flex items-center gap-2.5 shrink-0 focus-visible:outline-none py-1">
            <img
              src="/favicon-192.png"
              alt="LevelUp Crest"
              width="44"
              height="44"
              decoding="async"
              fetchPriority="high"
              className="hidden sm:block w-10 h-10 sm:w-11 sm:h-11 rounded-xl ring-1 ring-amber-400/30 shadow-md shrink-0 object-contain"
            />
            <BrandCrest className="h-7 sm:h-10" />
          </Link>

          {/* Zone 2: Primary Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main navigation">
            {NAV_LINKS.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 rounded-lg transition-colors ${
                    active
                      ? 'text-amber-300'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-active-bar"
                      className="absolute left-3.5 right-3.5 bottom-0.5 h-0.5 rounded-full bg-amber-400"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Primary CTA + Profile Icon + Mobile Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              to="/application-form"
              className="hidden sm:inline-flex items-center justify-center h-10 px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-sm font-bold whitespace-nowrap shrink-0 shadow-[0_8px_20px_-6px_rgba(240,180,41,0.55)] transition-all active:scale-[0.98]"
            >
              Apply Now
            </Link>

            <Link
              to="/application-form"
              className="sm:hidden inline-flex items-center justify-center h-8 px-3 rounded-full bg-amber-400 text-[#081b2f] text-[11px] font-bold whitespace-nowrap shrink-0 shadow-sm"
            >
              Apply
            </Link>

            {/* Profile Icon immediately after Apply Now */}
            <div
              ref={profileContainerRef}
              className="relative"
              onMouseEnter={() => setProfileHovered(true)}
              onMouseLeave={() => setProfileHovered(false)}
            >
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setProfileHovered(false);
                }}
                onFocus={() => setProfileHovered(true)}
                onBlur={() => setProfileHovered(false)}
                aria-label={isLoggedIn ? `Profile: ${hoverLabel}` : 'Open profile menu'}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                title={hoverLabel}
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                  isLoggedIn
                    ? 'bg-amber-400/20 border-amber-400 text-amber-300 hover:bg-amber-400/30 text-[11px] sm:text-xs font-extrabold'
                    : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                }`}
              >
                {isLoggedIn && initials ? (
                  <span>{initials}</span>
                ) : (
                  <FaUser className="text-sm" aria-hidden="true" />
                )}
              </button>

              {/* Hover Tooltip showing Full Name when logged in via Email */}
              <AnimatePresence>
                {profileHovered && !profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    role="tooltip"
                    className="pointer-events-none absolute right-0 top-full mt-2 z-50 px-3 py-1.5 rounded-lg bg-[#081b2f] border border-amber-400/40 text-white shadow-lg whitespace-nowrap"
                  >
                    <p className="text-xs font-bold text-amber-300 leading-tight">
                      {isLoggedIn ? profileName || authEmail : 'Student Profile'}
                    </p>
                    {!isLoggedIn && (
                      <p className="text-[10px] text-slate-300 leading-tight mt-0.5">
                        Click for Applications &amp; Email Login
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Click Dropdown showing Applications link & Email Login */}
              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    className="absolute right-0 top-full mt-2.5 w-72 rounded-2xl bg-white text-[#081b2f] shadow-[0_20px_45px_-12px_rgba(8,27,47,0.45)] border border-slate-200 overflow-hidden z-50"
                  >
                    {isLoggedIn ? (
                      <div className="bg-[#081b2f] text-white px-4 py-3.5 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-amber-400 text-[#081b2f] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {initials || <FaUser className="text-sm" aria-hidden="true" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-white truncate">
                            {profileName || 'Verified Student'}
                          </p>
                          <p className="text-xs text-amber-300 font-medium inline-flex items-center gap-1.5 truncate max-w-full">
                            <FaEnvelope className="shrink-0" aria-hidden="true" />
                            <span className="truncate">{authEmail}</span>
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#081b2f] text-white px-4 py-3.5">
                        <p className="text-sm font-extrabold text-white">Student Profile</p>
                        <p className="text-xs text-slate-300 mt-0.5">
                          Sign in with your email to track applications
                        </p>
                      </div>
                    )}

                    <div className="p-2.5 space-y-1.5">
                      <Link
                        to="/my-applications"
                        onClick={() => setProfileMenuOpen(false)}
                        role="menuitem"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 hover:bg-[#eef3ff] text-[#081b2f] hover:text-[#2459dc] flex items-center justify-between gap-2 text-sm font-bold transition-colors"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <FaClipboardList className="text-[#2459dc]" aria-hidden="true" />
                          My Applications
                        </span>
                        <FaChevronRight className="text-[11px] text-slate-400" aria-hidden="true" />
                      </Link>

                      <Link
                        to="/application-form"
                        onClick={() => setProfileMenuOpen(false)}
                        role="menuitem"
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 flex items-center justify-between gap-2 text-xs font-semibold transition-colors"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <FaFileAlt className="text-slate-400" aria-hidden="true" />
                          Start New Application
                        </span>
                        <FaChevronRight className="text-[10px] text-slate-400" aria-hidden="true" />
                      </Link>

                      {isLoggedIn ? (
                        <button
                          type="button"
                          onClick={handleSignOut}
                          role="menuitem"
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 flex items-center justify-center gap-2 text-xs font-bold transition-colors"
                        >
                          <FaSignOutAlt aria-hidden="true" /> Sign Out
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={openLoginModal}
                          role="menuitem"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white flex items-center justify-center gap-2 text-xs font-bold shadow-sm transition-colors"
                        >
                          <FaEnvelope className="text-sm text-amber-300" aria-hidden="true" /> Login with Email
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl border border-white/20 bg-white/10 text-white active:scale-95 transition-transform shrink-0"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                {mobileOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="4" y1="7" x2="20" y2="7" />
                    <line x1="4" y1="12" x2="20" y2="12" />
                    <line x1="4" y1="17" x2="20" y2="17" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom-Sheet Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-[#081b2f]/60 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              aria-label="Mobile navigation"
              className="fixed inset-x-0 bottom-0 z-50 lg:hidden bg-white rounded-t-3xl shadow-[0_-18px_50px_rgba(8,27,47,0.3)] border-t border-slate-200 px-5 pt-3 pb-6"
            >
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between mb-3">
                <div className="bg-[#081b2f] px-3 py-1.5 rounded-xl inline-flex items-center gap-2.5">
                  <img
                    src="/favicon-192.png"
                    alt="LevelUp Crest"
                    width="32"
                    height="32"
                    decoding="async"
                    className="w-8 h-8 rounded-lg ring-1 ring-amber-400/30 shrink-0 object-contain"
                  />
                  <BrandCrest className="h-8" />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <nav className="grid grid-cols-2 gap-2 mb-3">
                {NAV_LINKS.map((item) => {
                  const active = isActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#eef3ff] text-[#2459dc] border border-[#2459dc]/25'
                          : 'bg-slate-50 text-[#0b2239] border border-slate-200/70 hover:bg-slate-100'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <span className="text-[11px] font-bold">Active</span>}
                    </Link>
                  );
                })}
                <Link
                  to="/my-applications"
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[46px] px-3.5 rounded-xl bg-slate-50 text-[#0b2239] border border-slate-200/70 hover:bg-slate-100 flex items-center justify-between text-sm font-semibold"
                >
                  <span>My Applications</span>
                  <FaClipboardList className="text-xs text-[#2459dc]" aria-hidden="true" />
                </Link>
              </nav>

              <div className="grid grid-cols-2 gap-2.5">
                {isLoggedIn ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 text-[#0b2239] text-sm font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FaSignOutAlt aria-hidden="true" /> Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openLoginModal}
                    className="min-h-[46px] rounded-xl bg-[#2459dc] text-white text-sm font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FaEnvelope className="text-sm" aria-hidden="true" /> Email Login
                  </button>
                )}
                <Link
                  to="/application-form"
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[46px] rounded-xl bg-[#0e3447] text-white text-sm font-semibold flex items-center justify-center shadow-sm"
                >
                  Start Application
                </Link>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Email OTP Login Modal (Name + Email Address) */}
      <AnimatePresence>
        {loginModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLoginModalOpen(false)}
              className="fixed inset-0 bg-[#081b2f]/65 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="email-login-title"
              className="relative z-10 w-full max-w-md rounded-3xl bg-white text-[#081b2f] shadow-[0_28px_60px_-14px_rgba(8,27,47,0.5)] border border-slate-200 overflow-hidden"
            >
              <div className="bg-[#081b2f] text-white px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center">
                    <FaEnvelope className="text-base" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id="email-login-title" className="text-base font-extrabold text-white">
                      Email Login
                    </h2>
                    <p className="text-xs text-slate-300">
                      {otpStep ? 'Enter the 6-digit code sent to your email' : 'Enter your name and email address'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(false)}
                  aria-label="Close login modal"
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <FaTimes aria-hidden="true" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {!otpStep ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="navbar-login-name" className="block text-xs font-bold text-[#081b2f]">
                        Full Name
                      </label>
                      <input
                        id="navbar-login-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Enter your full name"
                        value={loginName}
                        onChange={(e) => setLoginName(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0e3447] text-sm text-[#081b2f] focus:outline-none"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="navbar-login-email" className="block text-xs font-bold text-[#081b2f]">
                        Email Address
                      </label>
                      <input
                        id="navbar-login-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0e3447] text-sm text-[#081b2f] focus:outline-none"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={
                        loginBusy ||
                        loginName.trim().length < 2 ||
                        !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(loginEmail.trim())
                      }
                      className="w-full min-h-[46px] rounded-full bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <FaEnvelope className="text-sm text-amber-300" aria-hidden="true" />
                      {loginBusy ? 'Sending Code...' : 'Send Verification Code'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="navbar-login-otp" className="block text-xs font-bold text-[#081b2f]">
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
                        id="navbar-login-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="Enter 6-digit code"
                        value={loginOtp}
                        onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-base font-mono tracking-widest text-[#081b2f] focus:outline-none focus:border-[#0e3447]"
                        required
                      />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={loginBusy || loginOtp.length !== 6 || otpSecondsLeft === 0}
                        className="flex-1 min-h-[46px] rounded-full bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white text-sm font-bold transition-colors"
                      >
                        {loginBusy ? 'Verifying...' : 'Verify & Login'}
                      </button>
                      <button
                        type="button"
                        disabled={loginBusy}
                        onClick={() => {
                          setOtpStep(false);
                          setLoginOtp('');
                          setOtpSecondsLeft(0);
                          setResendCooldown(0);
                          setLoginError('');
                          setLoginNotice('');
                        }}
                        className="min-h-[46px] px-4 rounded-full border border-slate-200 text-xs font-semibold text-[#081b2f]"
                      >
                        Change
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                      <span>Didn&apos;t receive the code?</span>
                      <button
                        type="button"
                        disabled={loginBusy || resendCooldown > 0}
                        onClick={() => handleRequestOtp(null)}
                        className="font-bold text-[#2459dc] hover:underline disabled:text-slate-400 disabled:no-underline"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                  </form>
                )}

                {loginError && (
                  <p className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700" role="alert">
                    {loginError}
                  </p>
                )}
                {loginNotice && (
                  <p className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs font-semibold text-[#081b2f]" role="status">
                    {loginNotice}
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export { BrandCrest };
export default Navbar;