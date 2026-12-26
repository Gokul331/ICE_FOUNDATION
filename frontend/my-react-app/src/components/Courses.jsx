import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import Pagination from './Pagination';
import { getCourses, getColleges } from '../services/api';
import { campusImages } from '../data/campusImages';
import {
  formatCourseTitle,
  getCourseStreamMeta,
  getDegreeBadgeClass,
  getDegreeDuration,
  isDefaultAvailability,
  isDefaultShift,
  readShortlistIds,
  toggleShortlistId,
} from '../utils/shortlist';
import {
  FaSearch,
  FaTh,
  FaBars,
  FaFilter,
  FaTimes,
  FaLayerGroup,
  FaRupeeSign,
  FaClock,
  FaBookmark,
  FaRegBookmark,
  FaStar,
  FaUniversity,
  FaUsers,
  FaMapMarkerAlt,
  FaLaptopCode,
  FaBolt,
  FaMicrochip,
  FaDraftingCompass,
  FaCogs,
  FaFlask,
  FaBriefcase,
  FaHeartbeat,
  FaGraduationCap,
} from 'react-icons/fa';

const STREAM_ICONS = {
  computing: FaLaptopCode,
  electrical: FaBolt,
  electronics: FaMicrochip,
  civil: FaDraftingCompass,
  mechanical: FaCogs,
  health: FaHeartbeat,
  management: FaBriefcase,
  science: FaFlask,
  general: FaGraduationCap,
};

function StreamIconBadge({ courseName, categoryName }) {
  const meta = getCourseStreamMeta(courseName, categoryName);
  const Icon = STREAM_ICONS[meta.key] || FaGraduationCap;
  return (
    <span
      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl border flex items-center justify-center text-xs sm:text-sm shrink-0 ${meta.box}`}
      aria-hidden="true"
    >
      <Icon />
    </span>
  );
}

const DISTRICT_PRIORITY = [
  'Coimbatore',
  'Tiruchirappalli',
  'Salem',
  'Namakkal',
  'Erode',
  'Dindigul',
  'Tiruppur',
  'Perambalur',
  'Karur',
];

function getDegreeTypeDisplay(degreeType) {
  const display = {
    ug: 'UG',
    pg: 'PG',
    diploma: 'Diploma',
    phd: 'PhD',
    integrated: 'Integrated',
    pg_diploma: 'PG Diploma',
    post_diploma: 'Post Diploma',
    pg_certificate: 'PG Certificate',
  };
  return display[degreeType?.toLowerCase()] || degreeType || 'UG';
}

function MobileCourseFilterSheet({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset,
  uniqueDistricts,
  uniqueDegreeTypes,
  uniqueCategories,
  uniqueShifts,
  uniqueAvailabilities,
}) {
  const [local, setLocal] = useState(filters);

  useEffect(() => {
    setLocal(filters);
  }, [filters, isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-[#081b2f]/50 backdrop-blur-[2px] md:hidden"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed inset-x-0 bottom-0 z-50 md:hidden bg-white rounded-t-3xl border-t border-slate-200 px-5 pt-3 pb-6 shadow-[0_-18px_50px_rgba(8,27,47,0.25)] max-h-[85vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#081b2f]">Filter Courses</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <FaTimes />
              </button>
            </div>

            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  District
                </label>
                <select
                  value={local.district}
                  onChange={(e) => setLocal({ ...local, district: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-[#081b2f]"
                >
                  {uniqueDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d === 'All' ? 'All Districts' : d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Degree Level
                </label>
                <select
                  value={local.degreeType}
                  onChange={(e) => setLocal({ ...local, degreeType: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-[#081b2f]"
                >
                  <option value="All">All Degree Types</option>
                  {uniqueDegreeTypes.map((deg) => (
                    <option key={deg.code} value={deg.code}>
                      {deg.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Discipline Stream
                </label>
                <select
                  value={local.category}
                  onChange={(e) => setLocal({ ...local, category: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-[#081b2f]"
                >
                  {uniqueCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'All' ? 'All Categories' : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Shift
                  </label>
                  <select
                    value={local.shift}
                    onChange={(e) => setLocal({ ...local, shift: e.target.value })}
                    className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-[#081b2f]"
                  >
                    {uniqueShifts.map((s) => (
                      <option key={s} value={s}>
                        {s === 'All' ? 'All Shifts' : s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Mode
                  </label>
                  <select
                    value={local.availability}
                    onChange={(e) => setLocal({ ...local, availability: e.target.value })}
                    className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-[#081b2f]"
                  >
                    {uniqueAvailabilities.map((a) => (
                      <option key={a} value={a}>
                        {a === 'All' ? 'All Modes' : a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onReset();
                  onClose();
                }}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-[#081b2f]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  onApply(local);
                  onClose();
                }}
                className="min-h-[46px] rounded-xl bg-[#0e3447] text-white text-sm font-semibold shadow-sm"
              >
                Apply Filters
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Courses() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const resultsTopRef = useRef(null);

  const [courses, setCourses] = useState([]);
  const [collegesMap, setCollegesMap] = useState({});
  const [shortlistIds, setShortlistIds] = useState(() => readShortlistIds());
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // URL-synced filters & state
  const searchQuery = searchParams.get('q') || '';
  const filters = useMemo(
    () => ({
      district: searchParams.get('district') || 'All',
      degreeType: searchParams.get('degree') || 'All',
      category: searchParams.get('category') || 'All',
      shift: searchParams.get('shift') || 'All',
      availability: searchParams.get('mode') || 'All',
    }),
    [searchParams]
  );
  const sortBy = searchParams.get('sort') || 'name';
  const viewMode = searchParams.get('view') === 'list' ? 'list' : 'grid';
  const groupByCourse = searchParams.get('group') === '1';
  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === 'All' || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    if (resetPage) next.delete('page');
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    document.title = 'Explore Courses | LevelUp Education Consultancy';
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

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
        const [coursesData, collegesData] = await Promise.all([getCourses(), getColleges()]);
        if (!active) return;

        const coursesArray = Array.isArray(coursesData) ? coursesData : coursesData?.results || [];
        const collegesArray = Array.isArray(collegesData) ? collegesData : collegesData?.results || [];

        const map = {};
        collegesArray.forEach((c) => {
          map[String(c.college_id)] = {
            name: c.college_name,
            city: c.location_city,
            state: c.location_state,
            university: c.university,
            institution_type: c.institution_type,
            fees_range: c.fees_range || '',
            is_featured: Boolean(c.is_featured),
          };
        });

        setCollegesMap(map);
        setCourses(coursesArray);
        setError(null);
      } catch {
        if (active) setError('Failed to load academic programmes.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    window.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, []);

  const uniqueDistricts = useMemo(() => {
    const set = new Set();
    Object.values(collegesMap).forEach((c) => {
      if (c.city) set.add(c.city);
    });
    const list = Array.from(set);
    const priority = list
      .filter((d) => DISTRICT_PRIORITY.includes(d))
      .sort((a, b) => DISTRICT_PRIORITY.indexOf(a) - DISTRICT_PRIORITY.indexOf(b));
    const others = list.filter((d) => !DISTRICT_PRIORITY.includes(d)).sort();
    return ['All', ...priority, ...others];
  }, [collegesMap]);

  const uniqueCategories = useMemo(() => {
    const categories = new Set();
    courses.forEach((c) => {
      if (c.category_display) categories.add(c.category_display);
      else if (c.category) categories.add(c.category);
    });
    return ['All', ...Array.from(categories).sort()];
  }, [courses]);

  const uniqueDegreeTypes = useMemo(() => {
    const map = new Map();
    courses.forEach((c) => {
      if (c.degree_type && !map.has(c.degree_type)) {
        map.set(c.degree_type, c.degree_type_display || c.degree_type.toUpperCase());
      }
    });
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [courses]);

  const uniqueShifts = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.shift) set.add(c.shift);
    });
    return ['All', ...Array.from(set).sort()];
  }, [courses]);

  const uniqueAvailabilities = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.availability) set.add(c.availability);
    });
    return ['All', ...Array.from(set).sort()];
  }, [courses]);

  const filteredAndSortedCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = courses.filter((c) => {
      const name = c.course_name || '';
      const code = c.course_code || '';
      const collegeInfo = collegesMap[String(c.college)];
      const college = collegeInfo?.name || '';
      const city = collegeInfo?.city || c.college_details?.location_city || '';
      const category = c.category_display || c.category || '';
      const shift = c.shift || '';
      const availability = c.availability || 'FULL TIME';

      const matchesSearch =
        !q ||
        name.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q) ||
        college.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q);

      const matchesDistrict = filters.district === 'All' || city === filters.district;
      const matchesDegree =
        filters.degreeType === 'All' ||
        (c.degree_type && c.degree_type.toLowerCase() === filters.degreeType.toLowerCase());
      const matchesCategory = filters.category === 'All' || category === filters.category;
      const matchesShift = filters.shift === 'All' || shift === filters.shift;
      const matchesAvailability =
        filters.availability === 'All' || availability === filters.availability;

      return (
        matchesSearch &&
        matchesDistrict &&
        matchesDegree &&
        matchesCategory &&
        matchesShift &&
        matchesAvailability
      );
    });

    filtered.sort((a, b) => {
      if (sortBy === 'intake') {
        return (parseInt(b.intake, 10) || 0) - (parseInt(a.intake, 10) || 0);
      }
      return (a.course_name || '').localeCompare(b.course_name || '');
    });

    return filtered;
  }, [courses, collegesMap, searchQuery, filters, sortBy]);

  // Grouped courses summary for quick comparison ("42 colleges offering B.E. CSE")
  const groupedCourses = useMemo(() => {
    const map = new Map();
    filteredAndSortedCourses.forEach((c) => {
      const name = (c.course_name || '').trim();
      const deg = (c.degree_type || 'ug').toLowerCase();
      const key = `${deg}__${name.toUpperCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          course_name: name,
          degree_type: deg,
          degree_type_display: c.degree_type_display || getDegreeTypeDisplay(deg),
          category_display: c.category_display || c.category || 'General',
          collegesSet: new Set(),
          districtsSet: new Set(),
          totalIntake: 0,
        });
      }
      const entry = map.get(key);
      entry.collegesSet.add(String(c.college));
      const city = collegesMap[String(c.college)]?.city || c.college_details?.location_city;
      if (city) entry.districtsSet.add(city);
      const intakeNum = parseInt(c.intake, 10);
      if (!Number.isNaN(intakeNum)) entry.totalIntake += intakeNum;
    });
    const list = Array.from(map.values()).map((g) => {
      const sortedDistricts = Array.from(g.districtsSet).sort((a, b) => {
        const ai = DISTRICT_PRIORITY.indexOf(a);
        const bi = DISTRICT_PRIORITY.indexOf(b);
        if (ai !== -1 && bi !== -1) return ai - bi;
        if (ai !== -1) return -1;
        if (bi !== -1) return 1;
        return a.localeCompare(b);
      });
      return {
        ...g,
        collegeCount: g.collegesSet.size,
        districtCount: g.districtsSet.size,
        districtList: sortedDistricts,
      };
    });
    if (sortBy === 'intake') {
      list.sort((a, b) => b.totalIntake - a.totalIntake);
    } else {
      list.sort((a, b) => b.collegeCount - a.collegeCount || a.course_name.localeCompare(b.course_name));
    }
    return list;
  }, [filteredAndSortedCourses, collegesMap, sortBy]);

  const activeItems = groupByCourse ? groupedCourses : filteredAndSortedCourses;
  const pageSize = isMobile ? 6 : 12;
  const totalPages = Math.max(1, Math.ceil(activeItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return activeItems.slice(start, start + pageSize);
  }, [activeItems, safePage, pageSize]);

  const activeFilterCount =
    (filters.district !== 'All' ? 1 : 0) +
    (filters.degreeType !== 'All' ? 1 : 0) +
    (filters.category !== 'All' ? 1 : 0) +
    (filters.shift !== 'All' ? 1 : 0) +
    (filters.availability !== 'All' ? 1 : 0);

  const handlePageChange = (nextPage) => {
    updateParams({ page: nextPage <= 1 ? null : nextPage }, false);
    if (resultsTopRef.current) {
      resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleApplyNow = (course) => {
    const college = collegesMap[String(course.college)];
    navigate('/application-form', {
      state: {
        college: {
          college_id: course.college,
          college_name: college?.name || course.college_details?.college_name || 'Institution',
          location_city: college?.city || course.college_details?.location_city,
          location_state: college?.state || course.college_details?.location_state,
          university: college?.university,
          institution_type: college?.institution_type,
        },
        course,
      },
    });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const activeChips = [];
  if (searchQuery.trim()) {
    activeChips.push({
      key: 'q',
      label: `"${searchQuery.trim()}"`,
      onRemove: () => updateParams({ q: '' }),
    });
  }
  if (filters.district !== 'All') {
    activeChips.push({
      key: 'district',
      label: `District: ${filters.district}`,
      onRemove: () => updateParams({ district: '' }),
    });
  }
  if (filters.degreeType !== 'All') {
    const found = uniqueDegreeTypes.find((d) => d.code === filters.degreeType);
    activeChips.push({
      key: 'degree',
      label: `Level: ${found?.name || getDegreeTypeDisplay(filters.degreeType)}`,
      onRemove: () => updateParams({ degree: '' }),
    });
  }
  if (filters.category !== 'All') {
    activeChips.push({
      key: 'category',
      label: `Stream: ${filters.category}`,
      onRemove: () => updateParams({ category: '' }),
    });
  }
  if (filters.shift !== 'All') {
    activeChips.push({
      key: 'shift',
      label: `Shift: ${filters.shift}`,
      onRemove: () => updateParams({ shift: '' }),
    });
  }
  if (filters.availability !== 'All') {
    activeChips.push({
      key: 'mode',
      label: `Mode: ${filters.availability}`,
      onRemove: () => updateParams({ mode: '' }),
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Sculpted Dark Navy-Teal Banner */}
        <section className="dark-sculpt-band rounded-3xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shadow-[var(--depth-lg)]">
          <div className="lg:col-span-7 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
              Academic Programmes · Tamil Nadu
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              Your Future <span className="text-amber-300">Starts Here</span>
            </h1>
            <p className="text-sm text-slate-200 max-w-2xl">
              Compare{' '}
              <strong className="text-white tabular-nums">
                {courses.length ? courses.length.toLocaleString() : '3,000+'}
              </strong>{' '}
              UG, PG, and diploma specialisations across{' '}
              <strong className="text-white tabular-nums">
                {uniqueDistricts.length > 1 ? `${uniqueDistricts.length - 1}` : '9'}
              </strong>{' '}
              focused Tamil Nadu districts with duration, intake, and fee details.
            </p>
          </div>

          <div className="hidden md:block lg:col-span-5">
            <div className="relative h-32 rounded-2xl overflow-hidden border border-white/20 shadow-lg">
              <SafeImage
                src={campusImages.academic}
                alt="Students working in a university engineering laboratory"
                loading="eager"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#081b2f]/80 via-[#081b2f]/35 to-transparent" />
              <div className="absolute inset-y-0 left-4 flex flex-col justify-center text-white">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Programme Intake &amp; Shifts
                </span>
                <span className="text-base font-bold tabular-nums">
                  {uniqueCategories.length > 1
                    ? `${uniqueCategories.length - 1} Discipline Streams`
                    : 'Verified Specialisations'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Sticky Search & Filter Bar */}
        <section className="sticky top-[56px] sm:top-[72px] z-30 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-xl sm:rounded-2xl shadow-[var(--depth-sm)] p-2.5 sm:p-3.5 space-y-2">
          <div className="flex flex-col md:grid md:grid-cols-12 gap-2 items-stretch md:items-center">
            <div className="flex items-center gap-2 md:col-span-4">
              <div className="relative flex-1 min-w-0">
                <FaSearch
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => updateParams({ q: e.target.value })}
                  placeholder="Search course, college, or district..."
                  className="w-full h-9 sm:h-10 pl-8 pr-7 rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-[#081b2f] placeholder:text-slate-400 focus:border-[#2459dc] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => updateParams({ q: '' })}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#081b2f] p-1"
                  >
                    <FaTimes className="text-[11px]" />
                  </button>
                )}
              </div>

              {/* Mobile View Switch beside Search */}
              <div className="md:hidden inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 shrink-0">
                <button
                  type="button"
                  aria-label="Grid view"
                  onClick={() => updateParams({ view: '' }, false)}
                  className={`w-8 h-8 rounded-md flex items-center justify-center text-[11px] transition-colors ${
                    viewMode === 'grid' ? 'bg-white text-[#0e3447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <FaTh />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  onClick={() => updateParams({ view: 'list' }, false)}
                  className={`w-8 h-8 rounded-md flex items-center justify-center text-[11px] transition-colors ${
                    viewMode === 'list' ? 'bg-white text-[#0e3447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <FaBars />
                </button>
              </div>
            </div>

            <div className="hidden md:grid md:col-span-5 grid-cols-3 gap-2">
              <select
                aria-label="Filter by district"
                value={filters.district}
                onChange={(e) => updateParams({ district: e.target.value })}
                className="h-10 px-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                {uniqueDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Districts' : d}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by degree level"
                value={filters.degreeType}
                onChange={(e) => updateParams({ degree: e.target.value })}
                className="h-10 px-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                <option value="All">All Degrees</option>
                {uniqueDegreeTypes.map((deg) => (
                  <option key={deg.code} value={deg.code}>
                    {deg.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by discipline category"
                value={filters.category}
                onChange={(e) => updateParams({ category: e.target.value })}
                className="h-10 px-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                {uniqueCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Streams' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 md:flex md:col-span-3 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="md:hidden h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-[#081b2f] inline-flex items-center justify-center gap-1.5"
              >
                <FaFilter className="text-[#2459dc] text-[10px]" aria-hidden="true" />
                <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>

              <select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => updateParams({ sort: e.target.value === 'name' ? '' : e.target.value })}
                className="h-9 sm:h-10 px-2.5 rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50 text-[11px] sm:text-xs font-semibold text-[#081b2f] flex-1 min-w-0"
              >
                <option value="name">{groupByCourse ? 'Most Colleges' : 'Name A-Z'}</option>
                <option value="intake">Highest Intake</option>
              </select>

              <div className="hidden md:inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
                <button
                  type="button"
                  aria-label="Grid view"
                  onClick={() => updateParams({ view: '' }, false)}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs transition-colors ${
                    viewMode === 'grid' ? 'bg-white text-[#0e3447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <FaTh />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  onClick={() => updateParams({ view: 'list' }, false)}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs transition-colors ${
                    viewMode === 'list' ? 'bg-white text-[#0e3447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <FaBars />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Desktop Shift/Mode + Group-by-Course toggle */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="hidden md:flex items-center gap-2">
              <select
                aria-label="Filter by shift"
                value={filters.shift}
                onChange={(e) => updateParams({ shift: e.target.value })}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-[#081b2f]"
              >
                {uniqueShifts.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Shifts' : s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by study mode"
                value={filters.availability}
                onChange={(e) => updateParams({ mode: e.target.value })}
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-[#081b2f]"
              >
                {uniqueAvailabilities.map((a) => (
                  <option key={a} value={a}>
                    {a === 'All' ? 'All Modes' : a}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => updateParams({ group: groupByCourse ? '' : '1' })}
              className={`h-8 px-2.5 sm:px-3 rounded-lg text-[10.5px] sm:text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                groupByCourse
                  ? 'bg-[#0e3447] text-amber-300'
                  : 'bg-slate-100 text-[#081b2f] hover:bg-slate-200'
              }`}
            >
              <FaLayerGroup className="text-[10px]" aria-hidden="true" />
              {groupByCourse ? 'Grouped by Course' : 'Group by Course'}
            </button>

            <span className="md:hidden text-[11px] text-slate-500 tabular-nums shrink-0">
              <strong className="text-[#081b2f]">{activeItems.length.toLocaleString()}</strong>{' '}
              {groupByCourse ? 'courses' : 'programmes'}
            </span>
          </div>
        </section>

        {/* Results Summary + Active Filter Chips */}
        <div ref={resultsTopRef} className="scroll-mt-44 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-600 px-0.5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="hidden md:inline tabular-nums">
              Showing <strong className="text-[#081b2f]">{activeItems.length.toLocaleString()}</strong>{' '}
              {groupByCourse ? 'unique courses' : 'programmes'}
              {totalPages > 1 ? ` · Page ${safePage}/${totalPages}` : ''}
            </span>

            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#eef3ff] text-[#2459dc] font-semibold text-[10.5px] hover:bg-blue-100"
              >
                {chip.label} <FaTimes className="text-[8px]" aria-hidden="true" />
              </button>
            ))}

            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-[11px] font-bold text-[#081b2f] hover:text-[#2459dc]"
              >
                Clear all
              </button>
            )}
          </div>
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-52 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="corner-frame-card p-8 text-center space-y-3">
            <h2 className="text-lg font-bold text-[#081b2f]">{error}</h2>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-xl bg-[#0e3447] text-white text-sm font-semibold"
            >
              Try Again
            </button>
          </div>
        ) : activeItems.length === 0 ? (
          <div className="corner-frame-card p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-600">
              No programmes match your selected filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[44px] px-5 rounded-xl bg-[#0e3447] text-white text-sm font-semibold"
            >
              Reset filters
            </button>
          </div>
        ) : groupByCourse ? (
          <>
            <section
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-3.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
              }
            >
              {paginatedItems.map((group) => {
                const previewDistricts = group.districtList.slice(0, 2);
                const extraDistricts = group.districtList.length - previewDistricts.length;
                return (
                  <article
                    key={group.key}
                    className={`corner-frame-card p-3.5 sm:p-5 flex ${
                      viewMode === 'list'
                        ? 'flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4'
                        : 'flex-col justify-between gap-3 sm:gap-4'
                    }`}
                  >
                    <div className="flex flex-col flex-1 min-w-0 gap-2 sm:gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[9.5px] sm:text-[11px] font-bold uppercase tracking-wider min-w-0">
                          <span
                            className={`px-1.5 py-0.5 sm:px-2 rounded shrink-0 ${getDegreeBadgeClass(
                              group.degree_type
                            )}`}
                          >
                            {group.degree_type_display}
                          </span>
                          <span className="text-slate-500 truncate">{group.category_display}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-slate-500 shrink-0">
                          <FaClock className="text-[9px] sm:text-[10px]" aria-hidden="true" />
                          {getDegreeDuration(group.degree_type, group.course_name)}
                        </span>
                      </div>

                      <h2 className="text-[13.5px] sm:text-base font-extrabold text-[#081b2f] line-clamp-2 leading-snug">
                        {formatCourseTitle(group.course_name)}
                      </h2>

                      {previewDistricts.length > 0 && (
                        <p className="text-[11px] sm:text-xs text-slate-500 inline-flex items-center gap-1.5 line-clamp-1">
                          <FaMapMarkerAlt
                            className="text-[9px] sm:text-[10px] text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {previewDistricts.join(', ')}
                            {extraDistricts > 0 ? ` +${extraDistricts} more` : ''}
                          </span>
                        </p>
                      )}

                      <div className="mt-auto pt-2 sm:pt-2.5 border-t border-slate-100 text-[11px] sm:text-xs text-slate-600 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          <strong className="text-[#081b2f]">{group.collegeCount}</strong>{' '}
                          college{group.collegeCount === 1 ? '' : 's'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span>
                          <strong className="text-[#081b2f]">{group.districtCount}</strong>{' '}
                          district{group.districtCount === 1 ? '' : 's'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span>
                          <strong className="text-[#081b2f]">
                            {group.totalIntake ? group.totalIntake.toLocaleString() : '—'}
                          </strong>{' '}
                          seats
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        updateParams({
                          q: group.course_name,
                          degree: group.degree_type,
                          group: '',
                        })
                      }
                      className={`min-h-[34px] sm:min-h-[40px] px-3 sm:px-4 rounded-lg sm:rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-[11px] sm:text-xs font-bold text-white transition-colors ${
                        viewMode === 'list' ? 'sm:w-52 shrink-0' : 'w-full'
                      }`}
                    >
                      View {group.collegeCount} College{group.collegeCount === 1 ? '' : 's'}
                    </button>
                  </article>
                );
              })}
            </section>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              ariaLabel="Grouped courses pagination"
            />
          </>
        ) : (
          <>
            <section
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-3.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
              }
            >
              {paginatedItems.map((course, idx) => {
                const collegeKey = String(course.college);
                const college = collegesMap[collegeKey];
                const collegeTitle =
                  college?.name || course.college_details?.college_name || 'Institution';
                const city = college?.city || course.college_details?.location_city || '';
                const institutionType =
                  college?.institution_type || course.college_details?.institution_type || '';
                const university = college?.university || course.college_details?.university || '';
                const feesRange = college?.fees_range || course.college_details?.fees_range || '';
                const isFeatured = Boolean(college?.is_featured || course.college_details?.is_featured);
                const isSaved = shortlistIds.includes(collegeKey);
                const degreeText =
                  course.degree_type_display || getDegreeTypeDisplay(course.degree_type);
                const categoryText = course.category_display || course.category || 'General';
                const courseTitle = formatCourseTitle(course.course_name);
                const duration = getDegreeDuration(course.degree_type, course.course_name);
                const collegePath = `/colleges/${encodeURIComponent(course.college)}`;
                const showShiftBadge = course.shift && !isDefaultShift(course.shift);
                const showModeBadge =
                  course.availability && !isDefaultAvailability(course.availability);
                const showCourseType =
                  course.course_type &&
                  course.course_type.trim().toLowerCase() !==
                    (course.availability || '').trim().toLowerCase();
                const metaLine = [institutionType, university].filter(Boolean).join(' · ');

                return (
                  <article
                    key={course.course_id || idx}
                    className={`corner-frame-card p-3.5 sm:p-5 flex transition-shadow hover:shadow-[var(--depth-md)] ${
                      isFeatured ? 'border-amber-300/80 ring-1 ring-amber-200/60' : ''
                    } ${
                      viewMode === 'list'
                        ? 'flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4'
                        : 'flex-col justify-between gap-3 sm:gap-4'
                    }`}
                  >
                    <div className="flex flex-col flex-1 min-w-0 gap-2 sm:gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-[9.5px] sm:text-[11px] font-bold uppercase tracking-wider min-w-0">
                          <span
                            className={`px-1.5 py-0.5 sm:px-2 rounded shrink-0 ${getDegreeBadgeClass(
                              course.degree_type
                            )}`}
                          >
                            {degreeText}
                          </span>
                          {isFeatured && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 sm:px-2 rounded bg-amber-100 text-amber-800 shrink-0">
                              <FaStar className="text-[8px] sm:text-[9px]" aria-hidden="true" />
                              Featured
                            </span>
                          )}
                          <span className="text-slate-500 truncate">{categoryText}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShortlistIds(toggleShortlistId(collegeKey))}
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? `Remove ${collegeTitle} from shortlist`
                              : `Save ${collegeTitle} to shortlist`
                          }
                          title={isSaved ? 'Saved to shortlist' : 'Save college'}
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl border flex items-center justify-center text-[11px] sm:text-xs shrink-0 transition-colors ${
                            isSaved
                              ? 'bg-amber-50 border-amber-300 text-amber-600'
                              : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-[#0e3447] hover:text-[#0e3447]'
                          }`}
                        >
                          {isSaved ? (
                            <FaBookmark aria-hidden="true" />
                          ) : (
                            <FaRegBookmark aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      <h2 className="text-[13.5px] sm:text-base font-extrabold text-[#081b2f] line-clamp-2 leading-snug">
                        {courseTitle}
                      </h2>

                      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                        <StreamIconBadge
                          courseName={course.course_name}
                          categoryName={categoryText}
                        />
                        <div className="min-w-0 flex-1">
                          <Link
                            to={collegePath}
                            className="block text-[11px] sm:text-xs font-bold text-[#081b2f] hover:text-[#2459dc] line-clamp-1 transition-colors"
                          >
                            {collegeTitle}
                            {city ? (
                              <span className="font-semibold text-slate-500"> · {city}</span>
                            ) : null}
                          </Link>
                          {metaLine && (
                            <p className="text-[10px] sm:text-[11px] text-slate-500 inline-flex items-center gap-1 line-clamp-1 mt-0.5 max-w-full">
                              <FaUniversity
                                className="text-[8px] sm:text-[9px] text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{metaLine}</span>
                            </p>
                          )}
                        </div>
                      </div>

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

                      {viewMode === 'grid' && (
                        <div className="mt-auto pt-2 sm:pt-2.5 border-t border-slate-100 space-y-1.5 sm:space-y-2">
                          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
                            <div className="rounded-lg bg-slate-50 px-2 py-1.5 sm:px-2.5 flex items-center gap-1 min-w-0">
                              <FaClock
                                className="text-[9px] sm:text-[10px] text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-slate-500 truncate">Duration</span>
                              <strong className="text-[#081b2f] ml-auto truncate">
                                {duration}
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

                          {feesRange && (
                            <p className="text-[10.5px] sm:text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1 tabular-nums">
                              <FaRupeeSign className="text-[9px]" aria-hidden="true" />
                              <span>Est. college fees: {feesRange}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {viewMode === 'list' ? (
                      <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 md:w-auto shrink-0 border-t md:border-t-0 md:border-l border-slate-100 pt-2.5 md:pt-0 md:pl-4">
                        <div className="flex items-center justify-between sm:justify-start gap-3 text-[11px] sm:text-xs tabular-nums shrink-0">
                          <div>
                            <p className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                              Duration
                            </p>
                            <p className="font-bold text-[#081b2f]">{duration}</p>
                          </div>
                          <div>
                            <p className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                              Seats
                            </p>
                            <p className="font-bold text-[#081b2f]">{course.intake || '—'}</p>
                          </div>
                          {feesRange && (
                            <div className="text-right sm:text-left">
                              <p className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                                Est. Fees
                              </p>
                              <p className="font-bold text-emerald-700 inline-flex items-center gap-0.5">
                                <FaRupeeSign className="text-[9px]" aria-hidden="true" />
                                {feesRange}
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:w-52 shrink-0">
                          <Link
                            to={collegePath}
                            className="flex-1 min-h-[34px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg sm:rounded-xl border border-slate-200 hover:border-[#0e3447] text-[11px] sm:text-xs font-bold text-[#081b2f] flex items-center justify-center transition-colors whitespace-nowrap"
                          >
                            View College
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleApplyNow(course)}
                            className="flex-1 min-h-[34px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-[11px] sm:text-xs font-bold text-white transition-colors whitespace-nowrap"
                          >
                            Apply Now
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 items-center gap-2">
                        <Link
                          to={collegePath}
                          className="min-h-[34px] sm:min-h-[40px] px-2 rounded-lg sm:rounded-xl border border-slate-200 hover:border-[#0e3447] text-[11px] sm:text-xs font-bold text-[#081b2f] flex items-center justify-center transition-colors whitespace-nowrap"
                        >
                          View College
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleApplyNow(course)}
                          className="min-h-[34px] sm:min-h-[40px] px-2 rounded-lg sm:rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-[11px] sm:text-xs font-bold text-white transition-colors whitespace-nowrap"
                        >
                          Apply Now
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              ariaLabel="Courses pagination"
            />
          </>
        )}
      </main>

      <MobileCourseFilterSheet
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        filters={filters}
        onApply={(next) =>
          updateParams({
            district: next.district,
            degree: next.degreeType,
            category: next.category,
            shift: next.shift,
            mode: next.availability,
          })
        }
        onReset={clearFilters}
        uniqueDistricts={uniqueDistricts}
        uniqueDegreeTypes={uniqueDegreeTypes}
        uniqueCategories={uniqueCategories}
        uniqueShifts={uniqueShifts}
        uniqueAvailabilities={uniqueAvailabilities}
      />

      <Footer />
    </div>
  );
}

export default Courses;