import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar, { BrandCrest } from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { getCollegeDetail, getCollegeCourses } from '../services/api';
import { campusImages } from '../data/campusImages';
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
} from 'react-icons/fa';

function getDurationText(degreeType) {
  switch (degreeType?.toLowerCase()) {
    case 'ug':
      return '3 - 4 Years';
    case 'pg':
      return '2 Years';
    case 'diploma':
      return '3 Years';
    case 'post_diploma':
    case 'pg_diploma':
      return '1 - 2 Years';
    case 'pg_certificate':
      return '1 Year';
    case 'integrated':
      return '5 Years';
    default:
      return 'Full Time';
  }
}

function getCrestLetters(college) {
  if (college?.short_name) return college.short_name.slice(0, 4).toUpperCase();
  if (!college?.college_name) return 'LU';
  return college.college_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function CollegeDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const coursesRef = useRef(null);
  const galleryRef = useRef(null);

  const [college, setCollege] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(null);
  const [activeCategory, setActiveCategory] = useState(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        setCoursesLoading(true);
        setCoursesError(null);
        setActiveCategory(null);

        try {
          const collegeData = await getCollegeDetail(id);
          if (active) setCollege(collegeData);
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

  const groupedCourses = useMemo(() => {
    const grouped = {};
    courses.forEach((course) => {
      const cat =
        course.category_display || course.category || course.program_category || 'General';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(course);
    });
    return grouped;
  }, [courses]);

  const categories = useMemo(() => Object.keys(groupedCourses), [groupedCourses]);

  useEffect(() => {
    if (categories.length > 0 && (!activeCategory || !groupedCourses[activeCategory])) {
      setActiveCategory(categories[0]);
    }
  }, [categories, activeCategory, groupedCourses]);

  const currentCourses = groupedCourses[activeCategory] || [];

  const galleryImages = useMemo(() => {
    const imgs = [];
    if (college?.banner_image) imgs.push(college.banner_image);
    if (Array.isArray(college?.college_images)) imgs.push(...college.college_images);
    if (Array.isArray(college?.campus_images)) imgs.push(...college.campus_images);
    return imgs.filter(Boolean);
  }, [college]);

  const handleApplyNow = (course) => {
    navigate('/application-form', { state: { college, course } });
  };

  const scrollToCourses = (catName = null) => {
    if (catName && groupedCourses[catName]) {
      setActiveCategory(catName);
    }
    coursesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  const campusImage =
    displayCollege.banner_image ||
    displayCollege.college_images?.[0] ||
    displayCollege.campus_images?.[0] ||
    '/5.jpeg';

  const programmeNames = Array.isArray(displayCollege.courses_offered_display)
    ? displayCollege.courses_offered_display
    : [];

  const highlightStrip = [
    { icon: FaUniversity, title: 'Accredited Campus', sub: displayCollege.institution_type || 'Verified' },
    { icon: FaBookOpen, title: `${courses.length || 0} Programmes`, sub: 'Degree tracks listed' },
    { icon: FaUserGraduate, title: `${displayCollege.total_intake || '—'} Intake`, sub: 'Annual seat capacity' },
    { icon: FaMapMarkerAlt, title: displayCollege.location_city || 'Tamil Nadu', sub: displayCollege.location_state || 'India' },
    { icon: FaShieldAlt, title: 'Guided Admissions', sub: 'Free LevelUp support' },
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
      if (courses.length > 0) {
        handleApplyNow(courses[0]);
      } else {
        navigate('/application-form', { state: { college: displayCollege } });
      }
    }
  };

  const showcaseTiles = [
    {
      title: 'Academic Excellence',
      desc: 'Explore verified engineering, arts, science, and professional programmes.',
      img: campusImage,
      action: 'courses',
    },
    {
      title: 'Campus Labs & Learning',
      desc: 'Practical workshops, modern classrooms, and career skill preparation.',
      img: campusImages.academic,
      action: 'gallery',
    },
    {
      title: 'Direct Application Desk',
      desc: 'Submit your form online in 4 compact steps with LevelUp guidance.',
      img: campusImages.counselling,
      action: 'apply',
    },
  ];

  const infoRows = [
    {
      icon: FaMapMarkerAlt,
      label: `${displayCollege.location_city || 'District'}, ${displayCollege.location_state || 'Tamil Nadu'}${
        displayCollege.location_pincode ? ` - ${displayCollege.location_pincode}` : ''
      }`,
      sub: 'Campus location & region',
    },
    {
      icon: FaUniversity,
      label: displayCollege.university || 'Affiliated Tamil Nadu University',
      sub: 'Academic affiliation',
    },
    {
      icon: FaBookOpen,
      label: `${courses.length} Courses · ${displayCollege.total_intake || '—'} Total Intake`,
      sub: 'AICTE verified capacity',
      action: 'courses',
    },
    {
      icon: FaShieldAlt,
      label: `AICTE Code: ${displayCollege.aicte_id || displayCollege.short_name || 'Verified'}`,
      sub: `Women's: ${displayCollege.women === 'Y' ? 'Yes' : 'No'} · Minority: ${
        displayCollege.minority === 'Y' ? 'Yes' : 'No'
      }`,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* ── REF 3 UNIVERSITY PROFILE MASTER CARD ── */}
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-[var(--depth-md)] overflow-hidden">
          {/* Top Full-Width Cover Photo */}
          <div className="relative h-52 sm:h-72 bg-[#081b2f]">
            <SafeImage
              src={campusImage}
              alt={`${displayCollege.college_name} campus`}
              loading="eager"
              fallbackTitle={displayCollege.short_name || displayCollege.college_name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f]/80 via-[#081b2f]/20 to-[#081b2f]/40" />

            {/* Top Overlay Nav & Metrics */}
            <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-3">
              <Link
                to="/colleges"
                className="min-h-[38px] px-3.5 rounded-full bg-[#081b2f]/75 hover:bg-[#081b2f] backdrop-blur text-white text-xs font-semibold inline-flex items-center gap-2 border border-white/20 transition-colors"
              >
                <FaArrowLeft className="text-[10px]" aria-hidden="true" /> All Colleges
              </Link>

              <div className="flex items-center gap-2 text-xs font-semibold text-white bg-[#081b2f]/75 backdrop-blur px-3.5 py-2 rounded-full border border-white/20 tabular-nums">
                <span>{displayCollege.institution_type || 'Institution'}</span>
                <span className="text-white/40">·</span>
                <span className="text-amber-300">{courses.length} Courses</span>
              </div>
            </div>
          </div>

          {/* Profile Content + Overlapping Crest Shield */}
          <div className="px-5 sm:px-8 pb-7">
            {/* Overlapping Monogram Crest */}
            <div className="relative -mt-12 sm:-mt-14 mb-4 flex items-end justify-between gap-4">
              <div className="relative inline-block">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl bg-[#0e3447] border-4 border-white shadow-[var(--depth-md)] flex flex-col items-center justify-center text-center px-2">
                  <span className="font-display text-lg sm:text-xl font-extrabold text-amber-300 tracking-tight">
                    {getCrestLetters(displayCollege)}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-white/80 mt-0.5">
                    Campus
                  </span>
                </div>
                <span
                  aria-label="Verified institution"
                  className="w-7 h-7 rounded-full bg-[#2459dc] text-white border-2 border-white flex items-center justify-center text-xs shadow-sm absolute -right-2 -bottom-1"
                >
                  <FaCheckCircle />
                </span>
              </div>

              <span className="text-xs font-mono font-semibold text-slate-500 hidden sm:inline">
                ID: {displayCollege.aicte_id || displayCollege.college_id}
              </span>
            </div>

            {/* 2-Column University Summary + Structured Chevron Info Rows */}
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

                {programmeNames.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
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

              {/* Right Structured Info List with Chevrons (Ref 3 Style) */}
              <div className="lg:col-span-6 divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
                {infoRows.map((row) => {
                  const Icon = row.icon;
                  const RowTag = row.action ? 'button' : 'div';
                  return (
                    <RowTag
                      key={row.sub}
                      type={row.action ? 'button' : undefined}
                      onClick={row.action ? () => handleTileAction(row.action) : undefined}
                      className={`w-full py-3 flex items-center justify-between gap-3 text-left ${
                        row.action ? 'hover:bg-slate-50/90 transition-colors px-2 -mx-2 rounded-lg' : ''
                      }`}
                    >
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
                    </RowTag>
                  );
                })}
              </div>
            </div>

            {/* Ref 3 Horizontal Quick-Action Strip */}
            <div className="mt-6 pt-5 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-center">
              <button
                type="button"
                onClick={() => scrollToCourses()}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
              >
                <FaBookOpen className="text-[#2459dc]" aria-hidden="true" /> Courses ({courses.length})
              </button>

              <button
                type="button"
                onClick={() => galleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
              >
                <FaImages className="text-[#2459dc]" aria-hidden="true" /> Gallery
              </button>

              <Link
                to="/contact"
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors"
              >
                <FaPhoneAlt className="text-[#2459dc]" aria-hidden="true" /> Ask Advisor
              </Link>

              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-semibold text-[#081b2f] flex items-center justify-center gap-2 transition-colors no-print"
              >
                <FaPrint className="text-[#2459dc]" aria-hidden="true" /> Print Profile
              </button>

              <button
                type="button"
                onClick={() =>
                  courses.length > 0
                    ? handleApplyNow(courses[0])
                    : navigate('/application-form', { state: { college: displayCollege } })
                }
                className="col-span-2 sm:col-span-1 min-h-[46px] px-4 rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                Apply Now <FaArrowRight className="text-[11px]" aria-hidden="true" />
              </button>
            </div>

            {/* Ref 3 5-Column Icon Highlight Strip */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-5 border-t border-slate-100">
              {highlightStrip.map((h) => {
                const Icon = h.icon;
                return (
                  <div key={h.title} className="flex items-start gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 text-[#0e3447] flex items-center justify-center text-xs shrink-0">
                      <Icon aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#081b2f] truncate">{h.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{h.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ref 3 3-Column Full-Bleed Showcase Tiles */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {showcaseTiles.map((tile) => (
                <button
                  key={tile.title}
                  type="button"
                  onClick={() => handleTileAction(tile.action)}
                  className="relative h-44 sm:h-48 rounded-2xl overflow-hidden group text-left shadow-sm"
                >
                  <SafeImage
                    src={tile.img}
                    alt={tile.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f]/90 via-[#081b2f]/35 to-transparent" />
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2 text-white">
                    <div>
                      <h2 className="text-base font-extrabold text-white">{tile.title}</h2>
                      <p className="text-[11px] text-slate-200 line-clamp-2 mt-0.5">{tile.desc}</p>
                    </div>
                    <span className="w-8 h-8 rounded-full border border-white/50 group-hover:bg-amber-400 group-hover:border-amber-400 group-hover:text-[#081b2f] flex items-center justify-center shrink-0 transition-colors">
                      <FaArrowRight className="text-[10px]" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ── COURSES EXPLORER SECTION (L-Corner Cards + Stream Filters) ── */}
        <section ref={coursesRef} className="scroll-mt-24 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                Programmes Offered
              </p>
              <h2 className="text-2xl font-extrabold text-[#081b2f]">
                Available Courses ({courses.length})
              </h2>
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-[#0e3447] border-[#0e3447] text-white'
                          : 'bg-white border-slate-200 text-[#081b2f] hover:border-[#2459dc]'
                      }`}
                    >
                      {cat} ({groupedCourses[cat].length})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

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
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentCourses.map((course, idx) => (
                <article
                  key={course.id || course.course_id || idx}
                  className="corner-frame-card p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#2459dc]">
                        {course.degree_type_display || course.degree_type?.toUpperCase() || 'COURSE'}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {course.intake ? `Intake: ${course.intake}` : course.course_code || '—'}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#081b2f] line-clamp-2">
                      {course.course_name}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {course.shift || getDurationText(course.degree_type)} ·{' '}
                      {course.availability || 'FULL TIME'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyNow(course)}
                    className="min-h-[42px] w-full rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    Apply Now <FaChevronRight className="text-[10px]" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ── GALLERY & ADMISSION HELPDESK SPLIT ── */}
        <section ref={galleryRef} className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3 shadow-[var(--depth-sm)]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#081b2f]">Campus Gallery</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {galleryImages.length || 1} view{galleryImages.length === 1 ? '' : 's'}
              </span>
            </div>

            {galleryImages.length > 0 ? (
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
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="h-40 rounded-2xl overflow-hidden">
                  <SafeImage
                    src="/5.jpeg"
                    alt="Representative campus architecture"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="h-40 rounded-2xl overflow-hidden">
                  <SafeImage
                    src={campusImages.campus}
                    alt="Academic building exterior"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-5 dark-sculpt-band rounded-3xl p-6 text-white flex flex-col justify-between gap-4 shadow-[var(--depth-md)]">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/favicon-512.png"
                  alt="LevelUp Crest"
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
            <div className="flex flex-wrap gap-2.5">
              <a
                href="tel:+919003324560"
                className="min-h-[42px] px-4 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-xs font-bold inline-flex items-center gap-2 tabular-nums"
              >
                <FaPhoneAlt className="text-[11px]" aria-hidden="true" /> +91 90033 24560
              </a>
              <Link
                to="/contact"
                className="min-h-[42px] px-4 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold inline-flex items-center"
              >
                Book Consultation
              </Link>
            </div>
          </aside>
        </section>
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
