import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

const NAV_LINKS = [
  { to: '/colleges', label: 'Colleges' },
  { to: '/courses', label: 'Courses' },
  { to: '/my-applications', label: 'Applications' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

const MOBILE_LINKS = [{ to: '/', label: 'Home' }, ...NAV_LINKS];

function BrandCrest({ className = 'h-8 sm:h-9' }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap shrink-0">
      <img
        src="/levelup-logo-horizontal.png"
        alt="LevelUp Consultancy"
        className={`${className} w-auto object-contain select-none`}
      />
    </span>
  );
}

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-200 bg-[#081b2f]/95 backdrop-blur-md text-white border-b border-white/10 ${
          scrolled ? 'shadow-[0_12px_30px_-10px_rgba(8,27,47,0.65)]' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Official Brand Logo */}
          <Link to="/" className="shrink-0 focus-visible:outline-none py-1">
            <BrandCrest />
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

          {/* Zone 3: Primary CTA + Mobile Controls */}
          <div className="flex items-center gap-2 shrink-0">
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
                <div className="bg-[#081b2f] px-3 py-1.5 rounded-xl inline-flex items-center">
                  <BrandCrest className="h-7" />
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

              <nav className="grid grid-cols-2 gap-2 mb-4">
                {MOBILE_LINKS.map((item) => {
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
              </nav>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/contact"
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 text-[#0b2239] text-sm font-semibold flex items-center justify-center"
                >
                  Free Consultation
                </Link>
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
    </>
  );
}

export { BrandCrest };
export default Navbar;