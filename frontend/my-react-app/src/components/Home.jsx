import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getColleges } from '../services/api';
import { campusImages } from '../data/campusImages';
import { getCollegeMonogram, getInstitutionTheme } from '../utils/shortlist';
import Navbar from './Navbar';
import Footer from './Footer';
import Tilt3DCard from './Tilt3DCard';
import SafeImage from './SafeImage';
import {
  FaArrowRight,
  FaChevronLeft,
  FaChevronRight,
  FaChevronDown,
  FaPhoneAlt,
  FaWhatsapp,
  FaMapMarkerAlt,
  FaUniversity,
  FaCompass,
  FaBookOpen,
  FaFileSignature,
  FaAward,
  FaHeadset,
  FaStar,
  FaUsers,
  FaRupeeSign,
} from 'react-icons/fa';

const SERVICE_ITEMS = [
  {
    num: '01',
    icon: FaCompass,
    title: 'Admission Guidance',
    desc: 'Navigate Tamil Nadu counselling and direct campus admission rounds with advisor support.',
    to: '/application-form',
    cta: 'Start form',
  },
  {
    num: '02',
    icon: FaHeadset,
    title: 'Personal Counselling',
    desc: 'Free 1-on-1 consultations shaped around your 12th marks, district, and budget.',
    to: '/contact',
    cta: 'Book free call',
  },
  {
    num: '03',
    icon: FaBookOpen,
    title: 'Course Selection',
    desc: 'Compare UG, PG, and diploma specialisations with verified seat intake details.',
    to: '/courses',
    cta: 'Browse courses',
  },
  {
    num: '04',
    icon: FaUniversity,
    title: 'College Discovery',
    desc: 'Evaluate accredited engineering, medical, arts, and science campuses across 32 districts.',
    to: '/colleges',
    cta: 'Explore colleges',
  },
  {
    num: '05',
    icon: FaAward,
    title: 'Scholarship Clarity',
    desc: 'Check merit and category tuition support options cleanly before seat locking.',
    to: '/about',
    cta: 'Learn how',
  },
  {
    num: '06',
    icon: FaFileSignature,
    title: 'Application Tracking',
    desc: 'Submit your form once and track live admission milestones anytime via mobile number.',
    to: '/my-applications',
    cta: 'Track status',
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Share Your Goals',
    desc: 'Tell us your 12th/UG scores, preferred Tamil Nadu districts, and stream interests.',
    to: '/contact',
  },
  {
    step: '02',
    title: 'Shortlist Verified Campuses',
    desc: 'Compare AICTE-listed institutions, intake counts, and degree tracks side by side.',
    to: '/colleges',
  },
  {
    step: '03',
    title: 'Submit Guided Application',
    desc: 'Complete our clean 4-step online application form with advisor verification.',
    to: '/application-form',
  },
  {
    step: '04',
    title: 'Track & Confirm Seat',
    desc: 'Verify your mobile number anytime to review status updates and documentation.',
    to: '/my-applications',
  },
];

const STREAM_SHOWCASE = [
  {
    title: 'Engineering & Technology',
    subtitle: 'B.E., B.Tech & M.E. specialisations across Tamil Nadu campuses',
    image: campusImages.academic,
    alt: 'Engineering innovation lab students',
    to: '/courses',
  },
  {
    title: 'Medical & Allied Health',
    subtitle: 'Guided admission clarity for healthcare & life-science degrees',
    image: '/1.webp',
    alt: 'Medical and allied health students',
    to: '/colleges',
  },
  {
    title: 'Direct Campus Admissions',
    subtitle: 'Apply cleanly in 4 guided steps with zero consultancy fee',
    image: '/5.webp',
    alt: 'Modern university architecture at dusk',
    to: '/application-form',
  },
];

function Home() {
  const location = useLocation();
  const [colleges, setColleges] = useState([]);
  const [stats, setStats] = useState({ totalColleges: 0, totalDistricts: 0, totalCourses: 0 });
  const [loading, setLoading] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(16);
  const [alertMessage, setAlertMessage] = useState({ show: false, message: '', type: '' });

  const railRef = useRef(null);

  useEffect(() => {
    if (location.state?.success) {
      setAlertMessage({
        show: true,
        message: location.state.message || 'Application submitted successfully!',
        type: 'success',
      });
    } else if (location.state?.error) {
      setAlertMessage({
        show: true,
        message: location.state.message || 'An error occurred. Please try again.',
        type: 'error',
      });
    }
  }, [location.state]);

  useEffect(() => {
    let active = true;
    const fetchColleges = async () => {
      try {
        setLoading(true);
        const data = await getColleges();
        if (!active) return;
        const arr = Array.isArray(data) ? data : data?.results || [];
        const districts = new Set(arr.map((c) => c.location_city).filter(Boolean));
        const totalCourses = arr.reduce((sum, c) => sum + (c.courses_count || 0), 0);
        setStats({
          totalColleges: arr.length,
          totalDistricts: districts.size,
          totalCourses,
        });
        const sortedForShowcase = [...arr]
          .sort((a, b) => {
            if (Boolean(b.is_featured) !== Boolean(a.is_featured)) {
              return b.is_featured ? 1 : -1;
            }
            return (b.courses_count || 0) - (a.courses_count || 0);
          })
          .slice(0, 12);
        setColleges(sortedForShowcase);
      } catch {
        // Fallback handled in api layer
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchColleges();
    return () => {
      active = false;
    };
  }, []);

  const handleRailScroll = () => {
    const el = railRef.current;
    if (!el) return;
    const max = Math.max(el.scrollWidth - el.clientWidth, 1);
    setScrollProgress(Math.max(16, (el.scrollLeft / max) * 100));
  };

  const scrollRail = (dir) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.78, 300), behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1">
        {alertMessage.show && (
          <div className="bg-[#081b2f] px-4 sm:px-6 pt-3">
            <div className="max-w-7xl mx-auto">
              <div
                className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium border ${
                  alertMessage.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <span>{alertMessage.message}</span>
                <button
                  type="button"
                  onClick={() => setAlertMessage({ show: false, message: '', type: '' })}
                  className="text-xs font-bold px-2.5 py-1 rounded-lg hover:bg-black/5"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── 1. DEEP FOREST-NAVY SCULPTED HERO WITH WAVE NOTCH (Ref 2 Inspired) ── */}
        <section className="dark-sculpt-band relative pt-6 pb-16 sm:pt-10 sm:pb-24 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Editorial Copy + Hairline Metrics */}
              <div className="lg:col-span-6 space-y-5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
                  Tamil Nadu Admissions · Zero Service Fee
                </p>

                <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-[1.08] tracking-tight">
                  Start Your <span className="text-amber-300">Bright Future</span> With Clarity
                </h1>

                <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
                  Compare accredited Tamil Nadu colleges, explore UG and PG programmes, and complete your admission application with dedicated guidance at every milestone.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to="/application-form"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-sm font-bold shadow-[0_14px_30px_-8px_rgba(240,180,41,0.55)] transition-all active:scale-[0.98]"
                  >
                    Start Application <FaArrowRight className="text-xs" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/colleges"
                    className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 rounded-full bg-white/10 hover:bg-white/15 border border-white/25 text-white text-sm font-semibold transition-all"
                  >
                    <span className="w-6 h-6 rounded-full bg-amber-400 text-[#081b2f] inline-flex items-center justify-center text-[10px]">
                      <FaArrowRight aria-hidden="true" />
                    </span>
                    Explore Colleges
                  </Link>
                </div>

                {/* Vertical Hairline 3-Metric Strip (Ref 2 Signature) */}
                <div className="pt-4 grid grid-cols-3 divide-x divide-white/20 max-w-md">
                  <div className="pr-3 sm:pr-5">
                    <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                      1,000+
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">Students guided</div>
                  </div>
                  <div className="px-3 sm:px-5">
                    <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 tabular-nums">
                      {stats.totalColleges ? `${stats.totalColleges.toLocaleString()}+` : '1,278+'}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">TN colleges</div>
                  </div>
                  <div className="pl-3 sm:pl-5">
                    <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                      {stats.totalDistricts || 32}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">Districts</div>
                  </div>
                </div>
              </div>

              {/* Right 3D Architectural Media Composition */}
              <div className="lg:col-span-6 stage-3d">
                <div className="relative">
                  {/* Decorative architectural halo */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute -top-5 -right-5 w-40 h-40 rounded-full border border-amber-300/25 pointer-events-none"
                  />

                  <Tilt3DCard
                    maxTilt={4}
                    className="rounded-3xl border border-white/20 bg-[#0d2b42]/80 p-2 shadow-[0_32px_70px_-16px_rgba(3,10,20,0.75)]"
                  >
                    <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-slate-900">
                      <SafeImage
                        src={campusImages.main}
                        alt="South Indian university campus courtyard"
                        loading="eager"
                        fetchPriority="high"
                        fallbackTitle="LevelUp Campus"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f]/80 via-transparent to-transparent" />
                      <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3 text-white">
                        <div>
                          <p className="text-[11px] uppercase tracking-wider font-bold text-amber-300">
                            Verified Directory
                          </p>
                          <p className="text-sm sm:text-base font-bold leading-snug">
                            Engineering, Medical, Arts &amp; Design
                          </p>
                        </div>
                        <span className="hidden sm:inline-block text-xs font-semibold text-amber-200 tabular-nums shrink-0">
                          {stats.totalCourses ? `${stats.totalCourses.toLocaleString()} courses` : 'AICTE Listed'}
                        </span>
                      </div>
                    </div>
                  </Tilt3DCard>

                  {/* Overlapping 3D Portrait Advisor Card */}
                  <div className="hidden sm:flex items-center gap-3 glass-3d-panel rounded-2xl p-2.5 pr-4 absolute -bottom-5 -left-5 z-20 max-w-[270px]">
                    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-slate-200">
                      <SafeImage
                        src={campusImages.counselling}
                        alt="Education counsellor guiding a student"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#081b2f]">Free 1-on-1 Advising</div>
                      <div className="text-[11px] text-slate-600 leading-tight mt-0.5">
                        Direct shortlist &amp; admission guidance
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sculpted Bottom Wave Notch Divider + Scroll Trigger (Ref 2 Signature) */}
          <div className="absolute inset-x-0 bottom-0 pointer-events-none leading-none">
            <svg
              viewBox="0 0 1440 74"
              preserveAspectRatio="none"
              className="w-full h-11 sm:h-16 block"
              aria-hidden="true"
            >
              <path
                d="M0,26 C380,44 590,44 652,16 C684,2 756,2 788,16 C850,44 1060,44 1440,26 L1440,74 L0,74 Z"
                fill="#ffffff"
              />
            </svg>
          </div>
          <a
            href="#why-levelup"
            aria-label="Scroll to services"
            className="absolute left-1/2 -translate-x-1/2 bottom-2.5 sm:bottom-3.5 z-20 w-10 h-10 rounded-full bg-[#0e3447] hover:bg-amber-400 text-white hover:text-[#081b2f] border-4 border-white shadow-md flex items-center justify-center transition-colors"
          >
            <FaChevronDown className="text-xs" aria-hidden="true" />
          </a>
        </section>

        {/* ── 2. L-CORNER ARCHITECTURAL SERVICES BAND (White Canvas, Zero Tabs) ── */}
        <section id="why-levelup" className="bg-white pt-6 pb-10 sm:pt-8 sm:pb-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-1.5">
              <p className="inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                <img
                  src="/favicon-192.png"
                  alt="LevelUp"
                  loading="lazy"
                  decoding="async"
                  className="w-5 h-5 rounded-md shadow-sm"
                />
                <span>Why Choose LevelUp</span>
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#081b2f]">
                Services Designed Around Your Admission
              </h2>
              <p className="text-sm text-slate-600">
                From college shortlisting to application tracking, every step stays transparent.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {SERVICE_ITEMS.map((service) => {
                const Icon = service.icon;
                return (
                  <Link
                    key={service.num}
                    to={service.to}
                    className="corner-frame-card p-5 sm:p-6 flex flex-col justify-between gap-4 group"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="inline-flex flex-row flex-nowrap items-center gap-3 self-start">
                        <span className="w-12 h-12 shrink-0 rounded-2xl bg-[#0e3447] group-hover:bg-[#2459dc] text-amber-300 group-hover:text-white inline-flex items-center justify-center text-lg shadow-sm transition-colors">
                          <Icon aria-hidden="true" />
                        </span>
                        <span aria-hidden="true" className="h-6 w-px bg-slate-200 shrink-0" />
                        <span className="font-mono text-base font-extrabold text-[#0e3447] group-hover:text-[#2459dc] tabular-nums shrink-0 leading-none transition-colors">
                          {service.num}
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#081b2f] group-hover:text-[#2459dc] transition-colors">
                        {service.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {service.desc}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0e3447] group-hover:text-[#2459dc]">
                      <span>{service.cta}</span>
                      <FaArrowRight className="text-[11px] group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 3. ADMISSION STEPS + TALL OVAL PORTRAIT + IMPACT METRICS (Ref 2 Split Row) ── */}
        <section className="py-10 sm:py-12 bg-[#f6f8fb] border-y border-slate-200/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                How It Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#081b2f]">
                Follow Four Simple Steps To Your College Seat
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left Column: Hairline-separated Numbered Steps */}
              <div className="lg:col-span-5 divide-y divide-slate-200/90">
                {PROCESS_STEPS.map((item) => (
                  <Link
                    key={item.step}
                    to={item.to}
                    className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4 group"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="font-mono text-xs font-bold text-[#2459dc] pt-1 tabular-nums">
                        {item.step}/
                      </span>
                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-extrabold text-[#081b2f] group-hover:text-[#2459dc] transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-white border border-slate-200 group-hover:bg-[#0e3447] group-hover:border-[#0e3447] group-hover:text-white text-[#081b2f] flex items-center justify-center shrink-0 mt-1 transition-colors">
                      <FaArrowRight className="text-[10px]" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>

              {/* Center Column: Tall Sculpted Oval Brand Medallion */}
              <div className="lg:col-span-4 flex justify-center stage-3d">
                <Tilt3DCard
                  maxTilt={3.5}
                  className="p-2.5 rounded-[999px] bg-white border border-slate-200 shadow-[var(--depth-lg)] max-w-[260px] sm:max-w-[290px] w-full"
                >
                  <div className="aspect-[3/4] rounded-[999px] overflow-hidden bg-gradient-to-b from-[#0b233b] via-[#081b2f] to-[#05111f] relative flex flex-col items-center justify-center px-6 py-9 text-center">
                    {/* Ambient gold glow & delicate inner arch ring */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(240,180,41,0.2),transparent_62%)] pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-2.5 rounded-[999px] border border-amber-400/20 pointer-events-none"
                    />

                    <div className="relative z-10 flex flex-col items-center gap-4">
                      <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-amber-300/90">
                        Official Advisory
                      </span>

                      <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[26px] overflow-hidden ring-1 ring-amber-400/30 shadow-[0_14px_34px_rgba(0,0,0,0.48)] bg-[#081b2f]">
                        <SafeImage
                          src="/favicon-192.png"
                          alt="LevelUp Consultancy crest logo"
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <SafeImage
                        src="/levelup-logo-horizontal.png"
                        alt="LevelUp Consultancy"
                        className="w-40 sm:w-44 h-auto object-contain select-none"
                      />

                      <span className="w-10 h-px bg-amber-400/50" aria-hidden="true" />

                      <div className="space-y-0.5">
                        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
                          Student First
                        </div>
                        <div className="text-xs font-semibold text-white/95">
                          End-to-End Advising
                        </div>
                      </div>
                    </div>
                  </div>
                </Tilt3DCard>
              </div>

              {/* Right Column: High-Contrast Vertical Tabular Metrics */}
              <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-4 lg:gap-5 text-center lg:text-right">
                {[
                  { val: '1,000+', label: 'Students Guided Across TN' },
                  {
                    val: stats.totalColleges ? `${stats.totalColleges.toLocaleString()}+` : '1,278+',
                    label: 'Accredited TN Institutions',
                  },
                  {
                    val: stats.totalCourses ? `${stats.totalCourses.toLocaleString()}+` : '5,000+',
                    label: 'Degree & Diploma Programmes',
                  },
                  { val: '100%', label: 'Free Advisory Support' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-3 lg:p-0 lg:pb-4 lg:border-b lg:last:border-b-0 border-slate-200/80 rounded-2xl lg:rounded-none bg-white lg:bg-transparent border lg:border-0"
                  >
                    <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#081b2f] tabular-nums">
                      {metric.val}
                    </div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">{metric.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. FEATURED COLLEGES DARK GLASS BAND (Ref 2 Lower Band + Horizontal 3D Rail) ── */}
        <section className="py-4 sm:py-6">
          <div className="max-w-7xl mx-auto px-3 sm:px-6">
            <div className="dark-sculpt-band rounded-3xl sm:rounded-[32px] p-5 sm:p-8 space-y-5 shadow-[var(--depth-lg)]">
              <div className="flex items-end justify-between gap-2 sm:gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
                    Tamil Nadu Directory
                  </p>
                  <h2 className="text-lg sm:text-3xl font-extrabold text-white mt-0.5 leading-tight">
                    Featured Colleges For You
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => scrollRail(-1)}
                    aria-label="Scroll colleges left"
                    className="hidden sm:flex w-10 h-10 rounded-full bg-white/10 hover:bg-amber-400 text-white hover:text-[#081b2f] border border-white/20 items-center justify-center transition-colors"
                  >
                    <FaChevronLeft className="text-xs" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRail(1)}
                    aria-label="Scroll colleges right"
                    className="hidden sm:flex w-10 h-10 rounded-full bg-white/10 hover:bg-amber-400 text-white hover:text-[#081b2f] border border-white/20 items-center justify-center transition-colors"
                  >
                    <FaChevronRight className="text-xs" />
                  </button>
                  <Link
                    to="/colleges"
                    className="h-8 sm:min-h-[40px] px-3 sm:px-4 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-[11px] sm:text-sm font-bold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap sm:ml-1"
                  >
                    All Colleges <FaArrowRight className="text-[10px] sm:text-xs" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {loading ? (
                <div className="flex gap-4 overflow-hidden">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="w-[80vw] sm:w-[295px] h-[250px] shrink-0 rounded-2xl bg-white/10 animate-pulse border border-white/10"
                    />
                  ))}
                </div>
              ) : (
                <>
                  <div
                    ref={railRef}
                    onScroll={handleRailScroll}
                    className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-2"
                  >
                    {colleges.map((college) => {
                      const monogram = getCollegeMonogram(college.college_name, college.short_name);
                      const theme = getInstitutionTheme(
                        college.institution_type,
                        college.is_featured
                      );
                      const barClass = college.is_featured
                        ? 'bg-amber-400'
                        : theme.key === 'govt'
                          ? 'bg-sky-300/70'
                          : theme.key === 'aided'
                            ? 'bg-blue-400/80'
                            : 'bg-white/25';

                      return (
                        <article
                          key={college.college_id}
                          className={`dark-glass-card w-[78vw] max-w-[272px] sm:w-[295px] sm:max-w-none shrink-0 snap-start flex flex-col justify-between overflow-hidden ${
                            college.is_featured ? 'ring-1 ring-amber-400/50' : ''
                          }`}
                        >
                          <div className={`h-1 sm:h-1.5 w-full shrink-0 ${barClass}`} />

                          <div className="p-3.5 sm:p-5 flex-1 flex flex-col gap-2.5 sm:gap-3">
                            <div className="flex items-start gap-2.5 sm:gap-3">
                              <div
                                className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-amber-400/15 border border-amber-300/35 text-amber-300 font-display font-extrabold text-[10px] sm:text-xs tracking-wide flex items-center justify-center shrink-0"
                                aria-hidden="true"
                              >
                                {monogram}
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                                  {college.is_featured && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 sm:px-2 rounded bg-amber-400 text-[#081b2f] text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                                      <FaStar className="text-[7px] sm:text-[8px]" aria-hidden="true" /> Featured
                                    </span>
                                  )}
                                  <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
                                    {college.institution_type || 'Institution'}
                                  </span>
                                </div>
                                <Link
                                  to={`/colleges/${college.college_id}`}
                                  className="block group"
                                >
                                  <h3 className="text-[13px] sm:text-base font-bold text-white group-hover:text-amber-300 line-clamp-2 leading-snug min-h-[36px] sm:min-h-[42px] transition-colors">
                                    {college.college_name}
                                  </h3>
                                </Link>
                              </div>
                            </div>

                            <div className="space-y-1 text-[11px] sm:text-xs">
                              <p className="text-slate-200 flex items-center gap-1.5 max-w-full">
                                <FaMapMarkerAlt
                                  className="text-[9px] sm:text-[10px] text-amber-300 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {college.location_city}, {college.location_state}
                                </span>
                              </p>
                              {college.university && (
                                <p className="text-slate-300/85 flex items-center gap-1.5 max-w-full">
                                  <FaUniversity
                                    className="text-[9px] sm:text-[10px] text-slate-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{college.university}</span>
                                </p>
                              )}
                            </div>

                            <div className="mt-auto pt-2 sm:pt-2.5 border-t border-white/10 space-y-1.5 sm:space-y-2">
                              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[10.5px] sm:text-xs tabular-nums">
                                <div className="rounded-lg bg-white/10 px-2 py-1.5 sm:px-2.5 flex items-center gap-1 min-w-0">
                                  <FaBookOpen
                                    className="text-[9px] sm:text-[10px] text-amber-300 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="text-slate-300 truncate">Courses</span>
                                  <strong className="text-white ml-auto">
                                    {college.courses_count || 0}
                                  </strong>
                                </div>
                                <div className="rounded-lg bg-white/10 px-2 py-1.5 sm:px-2.5 flex items-center gap-1 min-w-0">
                                  <FaUsers
                                    className="text-[9px] sm:text-[10px] text-sky-300 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="text-slate-300 truncate">Intake</span>
                                  <strong className="text-white ml-auto">
                                    {college.total_intake
                                      ? college.total_intake.toLocaleString()
                                      : '—'}
                                  </strong>
                                </div>
                              </div>

                              {college.fees_range && (
                                <p className="text-[10.5px] sm:text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1 tabular-nums">
                                  <FaRupeeSign className="text-[8px] sm:text-[9px]" aria-hidden="true" />
                                  <span>{college.fees_range}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="px-3.5 sm:px-5 pb-3.5 sm:pb-5 grid grid-cols-2 items-center gap-2">
                            <Link
                              to={`/colleges/${college.college_id}`}
                              className="min-h-[34px] sm:min-h-[40px] px-2 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] sm:text-xs font-semibold text-white flex items-center justify-center transition-colors whitespace-nowrap"
                            >
                              Details
                            </Link>
                            <Link
                              to="/application-form"
                              state={{ college }}
                              className="min-h-[34px] sm:min-h-[40px] px-2 rounded-lg sm:rounded-xl bg-amber-400 hover:bg-amber-300 text-[11px] sm:text-xs font-bold text-[#081b2f] flex items-center justify-center transition-colors whitespace-nowrap"
                            >
                              Apply
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="h-1 flex-1 max-w-xs bg-white/15 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all duration-150"
                        style={{ width: `${scrollProgress}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-300 font-medium">
                      Swipe or use arrows to browse featured campuses
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ── 5. FULL-BLEED STREAM SHOWCASE TILES + DIRECT SUPPORT BAR (Ref 3 Inspired) ── */}
        <section className="py-8 sm:py-10 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                  Explore Academic Pathways
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#081b2f]">
                  Start Exploring Streams &amp; Speak With Us
                </h2>
              </div>
              <Link
                to="/courses"
                className="text-xs sm:text-sm font-bold text-[#0e3447] hover:text-[#2459dc] inline-flex items-center gap-1.5"
              >
                View all programmes <FaArrowRight className="text-xs" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stage-3d">
              {STREAM_SHOWCASE.map((tile) => (
                <Link
                  key={tile.title}
                  to={tile.to}
                  className="relative h-52 sm:h-56 rounded-2xl overflow-hidden group shadow-[var(--depth-md)] block"
                >
                  <SafeImage
                    src={tile.image}
                    alt={tile.alt}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f]/90 via-[#081b2f]/35 to-transparent" />
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 text-white">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                        {tile.title}
                      </h3>
                      <p className="text-xs text-slate-200 mt-0.5 line-clamp-2">{tile.subtitle}</p>
                    </div>
                    <span className="w-9 h-9 rounded-full border border-white/50 group-hover:bg-amber-400 group-hover:border-amber-400 group-hover:text-[#081b2f] flex items-center justify-center shrink-0 transition-colors">
                      <FaArrowRight className="text-xs" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Compact Direct Support Strip */}
            <div className="corner-frame-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2459dc]">
                  Puduchatram, Namakkal &amp; Online Across Tamil Nadu
                </p>
                <h3 className="text-lg sm:text-xl font-extrabold text-[#081b2f]">
                  Need personalised advice before applying?
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  Call or message our admissions desk for free course matching and fee clarity.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <a
                  href="tel:+919003324560"
                  className="min-h-[44px] px-4 rounded-full bg-[#0e3447] hover:bg-[#081b2f] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors tabular-nums"
                >
                  <FaPhoneAlt className="text-xs text-amber-300" aria-hidden="true" /> +91 90033 24560
                </a>
                <a
                  href="https://wa.me/919003324560"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] px-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <FaWhatsapp className="text-sm" aria-hidden="true" /> WhatsApp
                </a>
                <Link
                  to="/contact"
                  className="min-h-[44px] px-4 rounded-full border border-slate-200 hover:border-[#0e3447] text-[#081b2f] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <FaMapMarkerAlt className="text-xs text-[#2459dc]" aria-hidden="true" /> Book Session
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Home;