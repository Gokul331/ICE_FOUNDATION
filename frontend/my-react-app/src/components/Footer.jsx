import { Link } from 'react-router-dom';
import { BrandCrest } from './Navbar';

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="dark-sculpt-band border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-6 lg:gap-8 pb-6 border-b border-white/10">
          {/* Brand Column */}
          <div className="col-span-2 lg:col-span-4 space-y-3">
            <Link to="/" className="inline-flex items-center gap-3">
              <img
                src="/favicon-512.png"
                alt="LevelUp Crest"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ring-1 ring-amber-400/30 shadow-md shrink-0 object-contain"
              />
              <BrandCrest className="h-10 sm:h-12" />
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Clear, practical education guidance to help Tamil Nadu students discover verified colleges, courses, and career paths.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-amber-300">
              <span>Free Counselling</span>
              <span className="text-white/30">·</span>
              <span>AICTE Verified Data</span>
              <span className="text-white/30">·</span>
              <span>32 TN Districts</span>
            </div>
          </div>

          {/* Explore Links */}
          <div className="col-span-1 lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Explore
            </h3>
            <ul className="space-y-2 text-sm text-slate-200">
              <li>
                <Link to="/colleges" className="hover:text-amber-300 transition-colors">
                  Colleges
                </Link>
              </li>
              <li>
                <Link to="/courses" className="hover:text-amber-300 transition-colors">
                  Courses
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-amber-300 transition-colors">
                  About LevelUp
                </Link>
              </li>
            </ul>
          </div>

          {/* Admissions Links */}
          <div className="col-span-1 lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Admissions
            </h3>
            <ul className="space-y-2 text-sm text-slate-200">
              <li>
                <Link to="/application-form" className="hover:text-amber-300 transition-colors">
                  Start Application
                </Link>
              </li>
              <li>
                <Link to="/my-applications" className="hover:text-amber-300 transition-colors">
                  Track My Applications
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-amber-300 transition-colors">
                  Book Consultation
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-amber-300 transition-colors">
                  Staff Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Direct Support */}
          <div className="col-span-2 lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Direct Support
            </h3>
            <div className="space-y-1.5 text-sm text-slate-200">
              <p>Puduchatram, Namakkal, Tamil Nadu</p>
              <p>
                <a href="mailto:info@levelup-consultancy.org" className="hover:text-amber-300 transition-colors">
                  info@levelup-consultancy.org
                </a>
              </p>
              <p className="tabular-nums">
                <a href="tel:+919003324560" className="hover:text-amber-300 transition-colors">
                  +91 90033 24560
                </a>
                <span className="mx-2 text-white/30">·</span>
                <a href="tel:+918778635855" className="hover:text-amber-300 transition-colors">
                  +91 87786 35855
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p className="inline-flex items-center gap-2">
            <img
              src="/favicon-512.png"
              alt="LevelUp Crest"
              className="w-5 h-5 rounded-md ring-1 ring-amber-400/20 shrink-0"
            />
            <span>&copy; {year} LevelUp Education Consultancy. All rights reserved.</span>
          </p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-white transition-colors">
              Mission &amp; Values
            </Link>
            <Link to="/contact" className="hover:text-white transition-colors">
              Contact Office
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;