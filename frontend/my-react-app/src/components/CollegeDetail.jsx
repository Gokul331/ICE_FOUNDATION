import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar, { BrandCrest } from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { getCollegeDetail, getCollegeCourses, getColleges } from '../services/api';
import {
  formatCourseTitle,
  getCollegeMonogram,
  getDegreeBadgeClass,
  getDegreeDuration,
  getInstitutionTheme,
  isDefaultAvailability,
  isDefaultShift,
  readShortlistIds,
  safeHttpUrl,
  toggleShortlistId,
} from '../utils/shortlist';
import {
  FaArrowLeft,
  FaArrowRight,
  FaMapMarkerAlt,
  FaUniversity,
  FaBookOpen,
  FaChevronRight,
  FaCheckCircle,
  FaShieldAlt,
  FaUserGraduate,
  FaPrint,
  FaPhoneAlt,
  FaImages,
  FaTimes,
  FaWhatsapp,
  FaExternalLinkAlt,
  FaShareAlt,
  FaRupeeSign,
  FaSearch,
  FaStar,
  FaBookmark,
  FaRegBookmark,
  FaClock,
  FaUsers,
} from 'react-icons/fa';

function DetailCrestBadge({ college, theme }) {
  const monogram = getCollegeMonogram(college?.college_name, college?.short_name);
  return (
    <div
      className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl border-4 border-white shadow-[var(--depth-md)] flex flex-col items-center justify-center text-center px-2 ${theme.crest}`}
    >
      <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
        {monogram}
      </span>
      <span className="text-[9px] font-bold uppercase tracking-wider opacity-75 mt-0.5">
        Campus
      </span>
    </div>
  );
}

function CollegeDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const coursesRef = useRef(null);
  const galleryRef = useRef(null);

  const [college, setCollege] = useState(null);
  const [courses, setCourses] = useState([]);
  const [similarColleges, setSimilarColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeLevel, setActiveLevel] = useState('All');
  const [courseSearch, setCourseSearch] = useState('');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [shortlistIds, setShortlistIds] = useState(() => readShortlistIds());
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    const syncShortlist = () => setShortlistIds(readShortlistIds());
    window.addEventListener('levelup-shortlist-changed', syncShortlist);
    window.addEventListener('storage', syncShortlist);
    return () => {
      window.removeEventListener('levelup-shortlist-changed', syncShortlist);
      window.removeEventListener('storage', syncShortlist);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        setCoursesLoading(true);
        setCoursesError(null);
        setActiveCategory('All');
        setActiveLevel('All');
        setCourseSearch('');
        setSimilarColleges([]);

        let loadedCollege = null;
        try {
          loadedCollege = await getCollegeDetail(id);
          if (active) setCollege(loadedCollege);
        } catch {
          if (active) {
            setCollege({
              college_name: 'College Details Unavailable',
              short_name: 'N/A',
              location_city: 'N/A',
              location_state: 'Tamil Nadu',
              address: 'Address information not available',
              all_images: [],
              college_images: [],
              campus_images: [],
              banner_image: null,
            });
          }
        }

        try {
          const coursesData = await getCollegeCourses(id);
          if (active) {
            if (Array.isArray(coursesData) && coursesData.length > 0) {
              setCourses(coursesData);
              setCoursesError(null);
            } else {
              setCourses([]);
              setCoursesError('No courses listed for this college.');
            }
          }
        } catch {
          if (active) {
            setCourses([]);
            setCoursesError('Unable to load courses right now.');
          }
        } finally {
          if (active) setCoursesLoading(false);
        }

        // Load similar colleges in the same district
        if (loadedCollege?.location_city) {
          try {
            const all = await getColleges({ city: loadedCollege.location_city });
            if (active && Array.isArray(all)) {
              const currentId = String(loadedCollege.college_id || loadedCollege.id);
              const others = all
                .filter((c) => String(c.college_id || c.id) !== currentId)
                .sort((a, b) => {
                  if (Boolean(b.is_featured) !== Boolean(a.is_featured)) {
                    return b.is_featured ? 1 : -1;
                  }
                  return (b.courses_count || 0) - (a.courses_count || 0);
                })
                .slice(0, 3);
              setSimilarColleges(others);
            }
          } catch {
            // optional recommendation section
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    window.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, [id]);

  // Dynamic page title & meta description for SEO
  useEffect(() => {
    if (!college?.college_name) return undefined;
    const prevTitle = document.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    document.title = `${college.college_name} — Courses, Fees & Admissions | LevelUp Consultancy`;
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        `Explore ${college.courses_count || courses.length} courses, intake, fee range, and admission guidance for ${college.college_name} in ${college.location_city || 'Tamil Nadu'}.`
      );
    }
    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
    };
  }, [college, courses.length]);

  const categories = useMemo(() => {
    const set = new Set();
    courses.forEach((course) => {
      const cat =
        course.category_display || course.category || course.program_category || 'General';
      set.add(cat);
    });
    return ['All', ...Array.from(set)];
  }, [courses]);

  const degreeLevels = useMemo(() => {
    const map = new Map();
    courses.forEach((c) => {
      if (c.degree_type) {
        map.set(c.degree_type.toLowerCase(), c.degree_type_display || c.degree_type.toUpperCase());
      }
    });
    return [{ code: 'All', name: 'All Levels' }, ...Array.from(map.entries()).map(([code, name]) => ({ code, name }))];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((course) => {
      const cat =
        course.category_display || course.category || course.program_category || 'General';
      const matchesCat = activeCategory === 'All' || cat === activeCategory;
      const matchesLevel =
        activeLevel === 'All' ||
        String(course.degree_type || '').toLowerCase() === activeLevel;
      const matchesQuery =
        !q ||
        String(course.course_name || '').toLowerCase().includes(q) ||
        String(course.course_code || '').toLowerCase().includes(q);
      return matchesCat && matchesLevel && matchesQuery;
    });
  }, [courses, activeCategory, activeLevel, courseSearch]);

  const galleryImages = useMemo(() => {
    const imgs = [];
    if (college?.banner_image) imgs.push(college.banner_image);
    if (Array.isArray(college?.college_images)) imgs.push(...college.college_images);
    if (Array.isArray(college?.campus_images)) imgs.push(...college.campus_images);
    return imgs.filter(Boolean);
  }, [college]);

  const handleApplyCollegeOnly = () => {
    navigate('/application-form', { state: { college: displayCollege } });
  };

  const handleApplyCourse = (course) => {
    navigate('/application-form', { state: { college: displayCollege, course } });
  };

  const scrollToCourses = (catName = null) => {
    if (catName && categories.includes(catName)) {
      setActiveCategory(catName);
    }
    coursesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareTitle = `${displayCollege.college_name} — LevelUp Consultancy`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: `Check courses and admissions for ${displayCollege.college_name} (${displayCollege.location_city}).`,
          url: shareUrl,
        });
        return;
      } catch {
        // user canceled or unsupported fallback
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // clipboard unavailable
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f6f8fb]">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
          <div className="h-80 rounded-3xl bg-white border border-slate-200 animate-pulse" />
        </main>
        <Footer />
      </div>
    );
  }

  const displayCollege = college || {
    college_name: 'College Details',
    short_name: 'N/A',
    location_city: 'Tamil Nadu',
    location_state: 'Tamil Nadu',
  };

  const currentId = String(displayCollege.college_id || displayCollege.id || id);
  const isSaved = shortlistIds.includes(currentId);
  const officialWebsite = safeHttpUrl(displayCollege.website);
  const mapsQuery = [displayCollege.college_name, displayCollege.address, displayCollege.location_city, displayCollege.location_state]
    .filter(Boolean)
    .join(', ');
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;
  const whatsappText = `Hi, I would like admission, fee structure, and seat availability details for ${displayCollege.college_name} (${displayCollege.location_city || 'Tamil Nadu'}).`;
  const whatsappUrl = `https://wa.me/919003324560?text=${encodeURIComponent(whatsappText)}`;

  const theme = getInstitutionTheme(displayCollege.institution_type, displayCollege.is_featured);
  const monogram = getCollegeMonogram(displayCollege.college_name, displayCollege.short_name);

  const programmeNames = Array.isArray(displayCollege.courses_offered_display)
    ? displayCollege.courses_offered_display
    : [];

  const highlightStrip = [
    { icon: FaUniversity, title: 'Accredited Campus', sub: displayCollege.institution_type || 'Verified' },
    { icon: FaBookOpen, title: `${courses.length || 0} Programmes`, sub: 'Degree tracks listed' },
    {
      icon: FaUserGraduate,
      title: `${displayCollege.total_intake ? displayCollege.total_intake.toLocaleString() : '—'} Intake`,
      sub: 'Annual seat capacity',
    },
    {
      icon: FaRupeeSign,
      title: displayCollege.fees_range || 'Ask for Fees',
      sub: 'Estimated annual range',
    },
    {
      icon: FaShieldAlt,
      title: 'Guided Admissions',
      sub: 'Free LevelUp support',
    },
  ];

  const handleTileAction = (action) => {
    if (action === 'courses') {
      scrollToCourses();
    } else if (action === 'gallery') {
      if (galleryImages.length > 0) {
        setCurrentImageIndex(0);
        setLightboxOpen(true);
      } else {
        galleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (action === 'apply') {
      handleApplyCollegeOnly();
    }
  };

  const showcaseTiles = [
    {
      title: 'Explore All Courses',
      desc: 'Browse verified programmes, seat intake, and degree durations offered here.',
      icon: FaBookOpen,
      tone: 'bg-[#eef3ff] text-[#2459dc]',
      action: 'courses',
    },
    {
      title: 'Location & Official Info',
      desc: 'View full address, Google Maps directions, affiliation, and official portal.',
      icon: FaMapMarkerAlt,
      tone: 'bg-emerald-50 text-emerald-700',
      action: 'gallery',
    },
    {
      title: 'Direct Application Desk',
      desc: 'Submit your form online in 4 compact steps with free LevelUp guidance.',
      icon: FaUserGraduate,
      tone: 'bg-amber-50 text-amber-700',
      action: 'apply',
    },
  ];

  const hasWomenInfo = displayCollege.women === 'Y' || displayCollege.women === 'N';
  const hasMinorityInfo = displayCollege.minority === 'Y' || displayCollege.minority === 'N';

  const infoRows = [
    {
      icon: FaMapMarkerAlt,
      label: `${displayCollege.location_city || 'District'}, ${displayCollege.location_state || 'Tamil Nadu'}${
        displayCollege.location_pincode ? ` - ${displayCollege.location_pincode}` : ''
      }`,
      sub: 'Open campus location in Google Maps',
      href: mapsUrl,
    },
    {
      icon: FaUniversity,
      label: displayCollege.university || 'Affiliated Tamil Nadu University',
      sub: 'Academic affiliation',
    },
    {
      icon: FaBookOpen,
      label: `${courses.length} Courses · ${
        displayCollege.total_intake ? displayCollege.total_intake.toLocaleString() : '—'
      } Total Intake`,
      sub: 'View all listed programmes',
      action: 'courses',
    },
    {
      icon: FaRupeeSign,
      label: displayCollege.fees_range || 'Fee structure available on enquiry',
      sub: displayCollege.has_real_aicte_id
        ? `AICTE Code: ${displayCollege.aicte_id}`
        : [
            hasWomenInfo ? `Women's: ${displayCollege.women === 'Y' ? 'Yes' : 'No'}` : null,
            hasMinorityInfo ? `Minority: ${displayCollege.minority === 'Y' ? 'Yes' : 'No'}` : null,
            displayCollege.institution_type || 'Estimated annual fees',
          ]
            .filter(Boolean)
            .join(' · '),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* Profile Master Card */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-[var(--depth-md)] overflow-hidden">
          <div
            className={`relative h-36 sm:h-44 bg-gradient-to-br ${theme.heroAccent} overflow-hidden`}
          >
            {/* Subtle architectural grid pattern (no stock photo) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-[0.14] bg-[linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] bg-[size:28px_28px]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center font-display font-black text-[68px] sm:text-[148px] leading-none tracking-[0.12em] text-white/[0.11] select-none pointer-events-none"
            >
              {monogram}
            </div>
            <div className="absolute bottom-3.5 right-4 sm:right-8 text-right pointer-events-none hidden sm:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300/80">
                {displayCollege.location_city || 'Tamil Nadu'}
              </p>
              <p className="text-xs font-semibold text-white/75">
                {displayCollege.university || 'Affiliated Institution'}
              </p>
            </div>

            <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-3 no-print">
              <Link
                to="/colleges"
                className="min-h-[38px] px-3.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur text-white text-xs font-semibold inline-flex items-center gap-2 border border-white/20 transition-colors"
              >
                <FaArrowLeft className="text-[10px]" aria-hidden="true" /> All Colleges
              </Link>

              <div className="flex items-center gap-2">
                {displayCollege.is_featured && (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-400 text-[#081b2f] text-[11px] font-extrabold uppercase tracking-wider shadow-sm">
                    <FaStar className="text-[10px]" aria-hidden="true" /> Featured
                  </span>
                )}
                <div className="flex items-center gap-2 text-xs font-semibold text-white bg-white/10 backdrop-blur px-3.5 py-2 rounded-full border border-white/20 tabular-nums">
                  <span>{displayCollege.institution_type || 'Institution'}</span>
                  <span className="text-white/40">·</span>
                  <span className="text-amber-300">{courses.length} Courses</span>
                </div>
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-8 pb-7">
            <div className="relative -mt-12 sm:-mt-14 mb-4 flex items-end justify-between gap-4">
              <div className="relative inline-block">
                <DetailCrestBadge college={displayCollege} theme={theme} />
                <span
                  aria-label="Verified institution"
                  className="w-7 h-7 rounded-full bg-[#2459dc] text-white border-2 border-white flex items-center justify-center text-xs shadow-sm absolute -right-2 -bottom-1"
                >
                  <FaCheckCircle />
                </span>
              </div>

              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setShortlistIds(toggleShortlistId(currentId))}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    isSaved
                      ? 'bg-amber-400 border-amber-400 text-[#081b2f]'
                      : 'bg-slate-50 border-slate-200 text-[#081b2f] hover:border-[#0e3447]'
                  }`}
                >
                  {isSaved ? <FaBookmark aria-hidden="true" /> : <FaRegBookmark aria-hidden="true" />}
                  {isSaved ? 'Shortlisted' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-[#0e3447] text-xs font-bold text-[#081b2f] inline-flex items-center gap-1.5 transition-colors"
                >
                  <FaShareAlt aria-hidden="true" />
                  {shareCopied ? 'Link Copied!' : 'Share'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-start gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#081b2f] leading-tight">
                    {displayCollege.college_name}
                  </h1>
                  <FaCheckCircle className="text-[#2459dc] text-lg shrink-0 mt-1.5" aria-hidden="true" />
                </div>

                <p className="text-xs sm:text-sm font-bold text-[#0e3447]">
                  {displayCollege.university || 'Affiliated Institution'} ·{' '}
                  {displayCollege.location_city}, {displayCollege.location_state}
                </p>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {displayCollege.address ||
                    `${displayCollege.college_name} offers career-focused undergraduate, postgraduate, and diploma programmes in ${displayCollege.location_city}, Tamil Nadu.`}
                </p>

                {displayCollege.notes && (
                  <p className="text-xs sm:text-sm text-[#0e3447] bg-[#eef3ff] border border-blue-200/70 rounded-xl px-3.5 py-2.5">
                    {displayCollege.notes}
                  </p>
                )}

                {programmeNames.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2 no-print">
                    {programmeNames.map((prog) => (
                      <button
                        key={prog}
                        type="button"
                        onClick={() => scrollToCourses(prog)}
                        className="min-h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-[#0e3447] hover:text-white text-xs font-semibold text-[#081b2f] transition-colors"
                      >
                        {prog}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
                {infoRows.map((row) => {
                  const Icon = row.icon;
                  const inner = (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-[#eef3ff] text-[#2459dc] flex items-center justify-center text-xs shrink-0">
                          <Icon aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[#081b2f] truncate">
                            {row.label}
                          </div>
                          <div className="text-[11px] text-slate-500">{row.sub}</div>
                        </div>
                      </div>
                      <FaChevronRight className="text-xs text-slate-400 shrink-0" aria-hidden="true" />
                    </>
                  );

                  if (row.href) {
                    return (
                      <a
                        key={row.sub}
                        href={row.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 transition-colors px-2 -mx-2 rounded-lg"
                      >
                        {inner}
                      </a>
                    );
                  }
                  if (row.action) {
                    return (
                      <button
                        key={row.sub}
                        type="button"
                        onClick={() => handleTileAction(row.action)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 transition-colors px-2 -mx-2 rounded-lg"
                      >
                        {inner}
                      </button>
                    );
                  }
                  return (
                    <div key={row.sub} className="w-full py-3 flex items-center justify-between gap-3 text-left">
                      {inner}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick-Action Strip */}
            <div className="mt-6 pt-5 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center no-print">
              <button
                type="button"
                onClick={() => scrollToCourses()}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
              >
                <FaBookOpen className="text-[#2459dc]" aria-hidden="true" /> Courses ({courses.length})
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 flex items-center justify-center gap-2 transition-colors"
              >
                <FaWhatsapp className="text-sm text-emerald-600" aria-hidden="true" /> WhatsApp
              </a>

              <Link
                to="/contact"
                state={{
                  subject: 'College Selection',
                  message: `Hi LevelUp team, I would like fee structure, eligibility, and admission guidance for ${displayCollege.college_name} (${displayCollege.location_city || 'Tamil Nadu'}).`,
                }}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
              >
                <FaPhoneAlt className="text-[#2459dc]" aria-hidden="true" /> Ask Advisor
              </Link>

              {officialWebsite ? (
                <a
                  href={officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
                >
                  <FaExternalLinkAlt className="text-[#2459dc] text-[11px]" aria-hidden="true" /> Website
                </a>
              ) : (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
                >
                  <FaMapMarkerAlt className="text-[#2459dc]" aria-hidden="true" /> Maps
                </a>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
              >
                <FaPrint className="text-[#2459dc]" aria-hidden="true" /> Print Profile
              </button>

              <button
                type="button"
                onClick={handleApplyCollegeOnly}
                className="col-span-2 sm:col-span-1 min-h-[44px] px-4 rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                Apply Now <FaArrowRight className="text-[11px]" aria-hidden="true" />
              </button>
            </div>

            {/* 5-Column Icon Highlight Strip */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-5 border-t border-slate-100">
              {highlightStrip.map((h) => {
                const Icon = h.icon;
                return (
                  <div key={h.sub} className="flex items-start gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 text-[#0e3447] flex items-center justify-center text-xs shrink-0">
                      <Icon aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#081b2f] truncate tabular-nums">{h.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{h.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 3-Column Quick Action Cards (no stock photos) */}
            <div className="mt-5 sm:mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 no-print">
              {showcaseTiles.map((tile) => {
                const TileIcon = tile.icon;
                return (
                  <button
                    key={tile.title}
                    type="button"
                    onClick={() => handleTileAction(tile.action)}
                    className="rounded-xl sm:rounded-2xl bg-slate-50 hover:bg-white border border-slate-200/80 hover:border-[#2459dc]/50 p-3.5 sm:p-5 group text-left shadow-sm hover:shadow-[var(--depth-md)] transition-all flex items-center md:items-start justify-between gap-3"
                  >
                    <div className="flex items-center md:items-start md:flex-col gap-3 md:gap-2 min-w-0">
                      <span
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-sm sm:text-base shrink-0 ${tile.tone}`}
                      >
                        <TileIcon aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-[13.5px] sm:text-base font-extrabold text-[#081b2f] group-hover:text-[#2459dc] transition-colors">
                          {tile.title}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-2 mt-0.5 sm:mt-1 leading-relaxed">
                          {tile.desc}
                        </p>
                      </div>
                    </div>
                    <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-slate-200 group-hover:bg-[#0e3447] group-hover:border-[#0e3447] group-hover:text-amber-300 text-slate-500 flex items-center justify-center shrink-0 transition-colors">
                      <FaArrowRight className="text-[9px] sm:text-[10px]" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Courses Explorer Section */}
        <section ref={coursesRef} className="scroll-mt-24 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                Programmes Offered
              </p>
              <h2 className="text-2xl font-extrabold text-[#081b2f]">
                Available Courses ({filteredCourses.length}
                {filteredCourses.length !== courses.length ? ` of ${courses.length}` : ''})
              </h2>
            </div>

            {courses.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 no-print">
                <div className="relative w-full sm:w-64">
                  <FaSearch
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search course name..."
                    className="w-full h-10 pl-8 pr-7 rounded-xl border border-slate-200 bg-white text-xs text-[#081b2f]"
                  />
                  {courseSearch && (
                    <button
                      type="button"
                      aria-label="Clear course search"
                      onClick={() => setCourseSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#081b2f]"
                    >
                      <FaTimes className="text-[11px]" />
                    </button>
                  )}
                </div>

                {degreeLevels.length > 2 && (
                  <div className="flex flex-wrap gap-1.5">
                    {degreeLevels.map((lvl) => (
                      <button
                        key={lvl.code}
                        type="button"
                        onClick={() => setActiveLevel(lvl.code)}
                        className={`h-10 px-3 rounded-xl text-xs font-bold border transition-colors ${
                          activeLevel === lvl.code
                            ? 'bg-[#2459dc] border-[#2459dc] text-white'
                            : 'bg-white border-slate-200 text-[#081b2f] hover:border-[#2459dc]'
                        }`}
                      >
                        {lvl.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {categories.length > 2 && (
            <div className="flex flex-wrap gap-2 no-print">
              {categories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#0e3447] border-[#0e3447] text-amber-300'
                        : 'bg-white border-slate-200 text-[#081b2f] hover:border-[#2459dc]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {coursesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : coursesError || courses.length === 0 ? (
            <div className="corner-frame-card p-6 text-center text-sm text-slate-600">
              {coursesError || 'No courses available for this institution.'}
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="corner-frame-card p-6 text-center space-y-2 text-sm text-slate-600">
              <p>No courses match your current search or filter.</p>
              <button
                type="button"
                onClick={() => {
                  setCourseSearch('');
                  setActiveCategory('All');
                  setActiveLevel('All');
                }}
                className="text-xs font-bold text-[#2459dc] hover:underline"
              >
                Reset course filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCourses.map((course, idx) => {
                const courseTitle = formatCourseTitle(course.course_name);
                const categoryText = course.category_display || course.category || '';
                const showShiftBadge = course.shift && !isDefaultShift(course.shift);
                const showModeBadge =
                  course.availability && !isDefaultAvailability(course.availability);
                const showCourseType =
                  course.course_type &&
                  course.course_type.trim().toLowerCase() !==
                    (course.availability || '').trim().toLowerCase();
                const courseWaText = `Hi, I would like fee and seat availability details for ${courseTitle} at ${displayCollege.college_name} (${displayCollege.location_city || 'Tamil Nadu'}).`;
                const courseWaUrl = `https://wa.me/919003324560?text=${encodeURIComponent(courseWaText)}`;

                return (
                  <article
                    key={course.id || course.course_id || idx}
                    className="corner-frame-card p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 hover:shadow-[var(--depth-md)] transition-shadow"
                  >
                    <div className="flex flex-col flex-1 gap-2 sm:gap-2.5">
                      <div className="flex items-center gap-1 sm:gap-1.5 text-[9.5px] sm:text-[11px] font-bold uppercase tracking-wider min-w-0">
                        <span
                          className={`px-1.5 py-0.5 sm:px-2 rounded shrink-0 ${getDegreeBadgeClass(
                            course.degree_type
                          )}`}
                        >
                          {course.degree_type_display || course.degree_type?.toUpperCase() || 'COURSE'}
                        </span>
                        {categoryText && (
                          <span className="text-slate-500 truncate">{categoryText}</span>
                        )}
                      </div>

                      <h3 className="text-[13.5px] sm:text-base font-extrabold text-[#081b2f] line-clamp-2 leading-snug">
                        {courseTitle}
                      </h3>

                      {(showCourseType || showShiftBadge || showModeBadge) && (
                        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-semibold">
                          {showCourseType && (
                            <span className="px-1.5 py-0.5 sm:px-2 rounded bg-slate-100 text-slate-700">
                              {course.course_type}
                            </span>
                          )}
                          {showShiftBadge && (
                            <span className="px-1.5 py-0.5 sm:px-2 rounded bg-amber-50 text-amber-800">
                              {course.shift}
                            </span>
                          )}
                          {showModeBadge && (
                            <span className="px-1.5 py-0.5 sm:px-2 rounded bg-slate-100 text-slate-700">
                              {course.availability}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-auto pt-2 sm:pt-2.5 border-t border-slate-100 grid grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5 sm:px-2.5 flex items-center gap-1 min-w-0">
                          <FaClock
                            className="text-[9px] sm:text-[10px] text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-slate-500 truncate">Duration</span>
                          <strong className="text-[#081b2f] ml-auto truncate">
                            {getDegreeDuration(course.degree_type, course.course_name)}
                          </strong>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5 sm:px-2.5 flex items-center gap-1 min-w-0 tabular-nums">
                          <FaUsers
                            className="text-[9px] sm:text-[10px] text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-slate-500 truncate">Seats</span>
                          <strong className="text-[#081b2f] ml-auto">
                            {course.intake || '—'}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 no-print">
                      <button
                        type="button"
                        onClick={() => handleApplyCourse(course)}
                        className="flex-1 min-h-[34px] sm:min-h-[40px] rounded-lg sm:rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        Apply Now <FaChevronRight className="text-[9px] sm:text-[10px]" aria-hidden="true" />
                      </button>
                      <a
                        href={courseWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Ask about ${courseTitle} on WhatsApp`}
                        title="Ask about this course on WhatsApp"
                        className="w-[34px] min-h-[34px] sm:w-[40px] sm:min-h-[40px] rounded-lg sm:rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm sm:text-base shrink-0 transition-colors"
                      >
                        <FaWhatsapp aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Campus Info / Gallery & Admission Helpdesk Split */}
        <section ref={galleryRef} className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[var(--depth-sm)]">
            {galleryImages.length > 0 ? (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#081b2f] inline-flex items-center gap-2">
                    <FaImages className="text-[#2459dc]" aria-hidden="true" /> Campus Gallery
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {galleryImages.length} photo{galleryImages.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {galleryImages.slice(0, 6).map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCurrentImageIndex(idx);
                        setLightboxOpen(true);
                      }}
                      className="rounded-xl overflow-hidden h-32 group border border-slate-200"
                    >
                      <SafeImage
                        src={img}
                        alt={`${displayCollege.college_name} gallery ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2459dc]">
                    Campus Overview
                  </p>
                  <h2 className="text-lg font-extrabold text-[#081b2f] mt-0.5">
                    Location &amp; Official Details
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Address
                    </p>
                    <p className="font-semibold text-[#081b2f] leading-relaxed">
                      {displayCollege.address || `${displayCollege.location_city}, ${displayCollege.location_state}`}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Affiliation &amp; Type
                    </p>
                    <p className="font-semibold text-[#081b2f]">
                      {displayCollege.university || 'Affiliated Institution'}
                    </p>
                    <p className="text-xs text-slate-600">
                      {displayCollege.institution_type || 'Accredited Institution'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5 no-print">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <FaMapMarkerAlt aria-hidden="true" /> Open in Google Maps
                  </a>
                  {officialWebsite && (
                    <a
                      href={officialWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl border border-slate-200 hover:border-[#0e3447] text-[#081b2f] text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <FaExternalLinkAlt className="text-[11px]" aria-hidden="true" /> Visit Official Website
                    </a>
                  )}
                </div>
              </>
            )}
          </div>

          <aside className="lg:col-span-5 dark-sculpt-band rounded-3xl p-6 text-white flex flex-col justify-between gap-4 shadow-[var(--depth-md)]">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/favicon-192.png"
                  alt="LevelUp Crest"
                  loading="lazy"
                  decoding="async"
                  className="w-7 h-7 rounded-lg ring-1 ring-amber-400/30 shrink-0"
                />
                <BrandCrest className="h-6 sm:h-7" />
              </div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Admission Helpdesk
              </div>
              <h3 className="text-xl font-extrabold text-white leading-snug">
                Need fee &amp; eligibility guidance for {displayCollege.short_name || 'this campus'}?
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Speak directly with our Tamil Nadu advisors for fee structure details, hostel facilities, and zero-fee application support.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 no-print">
              <a
                href="tel:+919003324560"
                className="min-h-[42px] px-4 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-xs font-bold inline-flex items-center gap-2 tabular-nums"
              >
                <FaPhoneAlt className="text-[11px]" aria-hidden="true" /> +91 90033 24560
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold inline-flex items-center gap-2"
              >
                <FaWhatsapp aria-hidden="true" /> Chat on WhatsApp
              </a>
            </div>
          </aside>
        </section>

        {/* Similar Colleges in Same District */}
        {similarColleges.length > 0 && (
          <section className="space-y-4 no-print">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                  Explore Nearby
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#081b2f]">
                  More Colleges in {displayCollege.location_city}
                </h2>
              </div>
              <Link
                to={`/colleges?district=${encodeURIComponent(displayCollege.location_city)}`}
                className="text-xs sm:text-sm font-bold text-[#2459dc] hover:text-[#081b2f] inline-flex items-center gap-1"
              >
                View all <FaChevronRight className="text-[10px]" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {similarColleges.map((sim) => {
                const simId = sim.college_id || sim.id;
                const simTheme = getInstitutionTheme(sim.institution_type, sim.is_featured);
                return (
                  <Link
                    key={simId}
                    to={`/colleges/${encodeURIComponent(simId)}`}
                    className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 hover:border-[#2459dc] shadow-[var(--depth-sm)] overflow-hidden flex flex-col justify-between transition-all group"
                  >
                    <div className={`h-1 w-full ${simTheme.bar}`} />
                    <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-start gap-2.5 sm:gap-3">
                        <div
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border font-display font-extrabold text-[10px] sm:text-[11px] flex items-center justify-center shrink-0 ${simTheme.crest}`}
                          aria-hidden="true"
                        >
                          {getCollegeMonogram(sim.college_name, sim.short_name)}
                        </div>
                        <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
                            <span className="text-[#2459dc] truncate">
                              {sim.institution_type || 'Institution'}
                            </span>
                            {sim.is_featured && (
                              <span className="text-amber-700 inline-flex items-center gap-0.5 shrink-0">
                                <FaStar className="text-[8px] sm:text-[9px]" aria-hidden="true" /> Featured
                              </span>
                            )}
                          </div>
                          <h3 className="text-[13px] sm:text-base font-extrabold text-[#081b2f] group-hover:text-[#2459dc] line-clamp-2 leading-snug transition-colors">
                            {sim.college_name}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                            {sim.university || `${sim.location_city}, Tamil Nadu`}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] sm:text-xs text-slate-600 tabular-nums">
                        <span>
                          <strong className="text-[#081b2f]">{sim.courses_count || 0}</strong> courses
                        </span>
                        <span className="font-bold text-emerald-700">
                          {sim.fees_range || 'View details →'}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {lightboxOpen && galleryImages.length > 0 && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close gallery"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <FaTimes />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-w-4xl w-full space-y-3 text-center">
            <img
              src={galleryImages[currentImageIndex]}
              alt={`Gallery ${currentImageIndex + 1}`}
              className="max-h-[78vh] mx-auto rounded-2xl object-contain"
            />
            <div className="flex items-center justify-center gap-4 text-white text-sm">
              <button
                type="button"
                onClick={() =>
                  setCurrentImageIndex((prev) =>
                    prev === 0 ? galleryImages.length - 1 : prev - 1
                  )
                }
                className="px-4 py-2 rounded-xl bg-white/15"
              >
                Prev
              </button>
              <span className="tabular-nums">
                {currentImageIndex + 1} / {galleryImages.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCurrentImageIndex((prev) =>
                    prev === galleryImages.length - 1 ? 0 : prev + 1
                  )
                }
                className="px-4 py-2 rounded-xl bg-white/15"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default CollegeDetail;
