import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaUser,
  FaWhatsapp,
  FaClipboardList,
  FaChevronRight,
  FaSignOutAlt,
  FaTimes,
  FaFileAlt,
} from 'react-icons/fa';
import {
  getApplicationAccessPhone,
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

const formatDisplayPhone = (phone) => {
  const digits = String(phone ?? '').replace(/\D/g, '').slice(-10);
  return digits ? `+91 ${digits}` : '';
};

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [authPhone, setAuthPhone] = useState(null);
  const [profileName, setProfileName] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileHovered, setProfileHovered] = useState(false);

  // WhatsApp OTP modal state
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginName, setLoginName] = useState('');
  const [loginPhone, setLoginPhone] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');

  const profileContainerRef = useRef(null);
  const location = useLocation();

  const syncAuthProfile = useCallback(async () => {
    try {
      const verifiedPhone = await getApplicationAccessPhone();
      const storedProfile = getApplicationUserProfile();
      if (verifiedPhone) {
        setAuthPhone(verifiedPhone);
        setProfileName(storedProfile?.name || '');
      } else {
        setAuthPhone(null);
        setProfileName('');
      }
    } catch {
      setAuthPhone(null);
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
    setLoginModalOpen(true);
  };

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    const cleanedName = loginName.trim();
    if (cleanedName.length < 2) {
      setLoginError('Please enter your full name.');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    setLoginNotice('');
    try {
      const mobile = await requestApplicationAccessCode(loginPhone, cleanedName);
      setLoginPhone(mobile);
      setOtpStep(true);
      setLoginNotice(
        isUsingLocalFallback()
          ? `Preview mode: enter any 4–6 digit WhatsApp OTP (e.g. 123456) for +91 ${mobile}.`
          : `WhatsApp OTP sent to +91 ${mobile}.`
      );
    } catch (err) {
      setLoginError(err.message || 'Could not send WhatsApp OTP. Please try again.');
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
      await verifyApplicationAccessCode(loginPhone, loginOtp, loginName.trim());
      await syncAuthProfile();
      setLoginModalOpen(false);
      setOtpStep(false);
      setLoginOtp('');
    } catch (err) {
      setLoginError(err.message || 'Could not verify WhatsApp OTP. Please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await signOutApplicationAccess();
    setAuthPhone(null);
    setProfileName('');
  };

  const isLoggedIn = Boolean(authPhone);
  const initials = getInitials(profileName);
  const hoverLabel = isLoggedIn
    ? profileName || formatDisplayPhone(authPhone)
    : 'Profile & Applications';

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-200 bg-[#081b2f]/95 backdrop-blur-md text-white border-b border-white/10 ${
          scrolled ? 'shadow-[0_12px_30px_-10px_rgba(8,27,47,0.65)]' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Zone 1: Official Brand Logo */}
          <Link to="/" className="inline-flex items-center gap-2.5 shrink-0 focus-visible:outline-none py-1">
            <img
              src="/favicon-512.png"
              alt="LevelUp Crest"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl ring-1 ring-amber-400/30 shadow-md shrink-0 object-contain"
            />
            <BrandCrest className="h-9 sm:h-10" />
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
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/application-form"
              className="hidden sm:inline-flex items-center justify-center h-10 px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-sm font-bold whitespace-nowrap shrink-0 shadow-[0_8px_20px_-6px_rgba(240,180,41,0.55)] transition-all active:scale-[0.98]"
            >
              Apply Now
            </Link>

            <Link
              to="/application-form"
              className="sm:hidden inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-full bg-amber-400 text-[#081b2f] text-xs font-bold whitespace-nowrap shrink-0 shadow-sm"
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
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                  isLoggedIn
                    ? 'bg-amber-400/20 border-amber-400 text-amber-300 hover:bg-amber-400/30 font-extrabold text-xs'
                    : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                }`}
              >
                {isLoggedIn && initials ? (
                  <span>{initials}</span>
                ) : (
                  <FaUser className="text-sm" aria-hidden="true" />
                )}
              </button>

              {/* Hover Tooltip showing Full Name when logged in via WhatsApp OTP */}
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
                      {isLoggedIn ? profileName || formatDisplayPhone(authPhone) : 'Student Profile'}
                    </p>
                    {!isLoggedIn && (
                      <p className="text-[10px] text-slate-300 leading-tight mt-0.5">
                        Click for Applications &amp; WhatsApp Login
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Click Dropdown showing Applications link & WhatsApp OTP Login */}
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
                          <p className="text-xs text-amber-300 font-medium inline-flex items-center gap-1 tabular-nums">
                            <FaWhatsapp aria-hidden="true" /> {formatDisplayPhone(authPhone)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#081b2f] text-white px-4 py-3.5">
                        <p className="text-sm font-extrabold text-white">Student Profile</p>
                        <p className="text-xs text-slate-300 mt-0.5">
                          Sign in with WhatsApp OTP to track applications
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
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-2 text-xs font-bold shadow-sm transition-colors"
                        >
                          <FaWhatsapp className="text-base" aria-hidden="true" /> Login with WhatsApp OTP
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
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-white/20 bg-white/10 text-white active:scale-95 transition-transform"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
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
                    src="/favicon-512.png"
                    alt="LevelUp Crest"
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
                    className="min-h-[46px] rounded-xl bg-emerald-600 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FaWhatsapp className="text-base" aria-hidden="true" /> WhatsApp Login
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

      {/* WhatsApp OTP Login Modal (Name + WhatsApp Number) */}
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
              aria-labelledby="whatsapp-login-title"
              className="relative z-10 w-full max-w-md rounded-3xl bg-white text-[#081b2f] shadow-[0_28px_60px_-14px_rgba(8,27,47,0.5)] border border-slate-200 overflow-hidden"
            >
              <div className="bg-[#081b2f] text-white px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                    <FaWhatsapp className="text-lg" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id="whatsapp-login-title" className="text-base font-extrabold text-white">
                      WhatsApp OTP Login
                    </h2>
                    <p className="text-xs text-slate-300">
                      {otpStep ? 'Enter the code sent to WhatsApp' : 'Enter your name and WhatsApp number'}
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
                      <label htmlFor="navbar-whatsapp-name" className="block text-xs font-bold text-[#081b2f]">
                        Full Name
                      </label>
                      <input
                        id="navbar-whatsapp-name"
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
                      <label htmlFor="navbar-whatsapp-phone" className="block text-xs font-bold text-[#081b2f]">
                        WhatsApp Number
                      </label>
                      <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-[#0e3447] overflow-hidden">
                        <span className="px-3.5 h-11 flex items-center bg-slate-100 border-r border-slate-200 text-sm font-bold text-[#081b2f]">
                          +91
                        </span>
                        <input
                          id="navbar-whatsapp-phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          placeholder="10-digit WhatsApp number"
                          maxLength={10}
                          value={loginPhone.replace(/\D/g, '').slice(-10)}
                          onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className="flex-1 h-11 px-3.5 bg-transparent text-sm text-[#081b2f] focus:outline-none tabular-nums"
                          required
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        loginBusy ||
                        loginName.trim().length < 2 ||
                        loginPhone.replace(/\D/g, '').length !== 10
                      }
                      className="w-full min-h-[46px] rounded-full bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <FaWhatsapp className="text-base" aria-hidden="true" />
                      {loginBusy ? 'Sending OTP...' : 'Send WhatsApp OTP'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="navbar-whatsapp-otp" className="block text-xs font-bold text-[#081b2f]">
                        WhatsApp Verification Code
                      </label>
                      <input
                        id="navbar-whatsapp-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={8}
                        placeholder="Enter 4–8 digit code"
                        value={loginOtp}
                        onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-base font-mono tracking-widest text-[#081b2f] focus:outline-none focus:border-[#0e3447]"
                        required
                      />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={loginBusy || loginOtp.length < 4}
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
                          setLoginError('');
                          setLoginNotice('');
                        }}
                        className="min-h-[46px] px-4 rounded-full border border-slate-200 text-xs font-semibold text-[#081b2f]"
                      >
                        Change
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