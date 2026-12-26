import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import Pagination from './Pagination';
import CompareModal from './CompareModal';
import { getColleges } from '../services/api';
import { campusImages } from '../data/campusImages';
import {
  getCollegeMonogram,
  getInstitutionTheme,
  MAX_COMPARE_COLLEGES,
  readShortlistIds,
  toggleShortlistId,
  writeShortlistIds,
} from '../utils/shortlist';
import {
  FaSearch,
  FaMapMarkerAlt,
  FaTh,
  FaBars,
  FaFilter,
  FaCheckCircle,
  FaTimes,
  FaStar,
  FaBookmark,
  FaRegBookmark,
  FaBalanceScale,
  FaRupeeSign,
  FaUniversity,
  FaBookOpen,
  FaUsers,
} from 'react-icons/fa';

const CITY_PRIORITY_ORDER = [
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

function CollegeMonogramCrest({ name, shortName, theme }) {
  return (
    <div
      className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border font-display font-extrabold text-[10px] sm:text-xs tracking-wide flex items-center justify-center shrink-0 shadow-sm ${theme.crest}`}
      aria-hidden="true"
    >
      {getCollegeMonogram(name, shortName)}
    </div>
  );
}

function MobileFilterSheet({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
  uniqueCities,
  uniqueCategories,
  uniqueInstitutionTypes,
  hasFeatured,
}) {
  const [localFilters, setLocalFilters] = useState(filters);

  useEffect(() => {
    setLocalFilters(filters);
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
            className="fixed inset-x-0 bottom-0 z-50 md:hidden bg-white rounded-t-3xl border-t border-slate-200 px-5 pt-3 pb-6 shadow-[0_-18px_50px_rgba(8,27,47,0.25)]"
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#081b2f]">Filter Colleges</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <FaTimes />
              </button>
            </div>

            <div className="space-y-3.5 mb-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  District
                </label>
                <select
                  value={localFilters.city}
                  onChange={(e) => setLocalFilters({ ...localFilters, city: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-[#081b2f]"
                >
                  {uniqueCities.map((city) => (
                    <option key={city} value={city}>
                      {city === 'All' ? 'All Districts' : city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Programme Category
                </label>
                <select
                  value={localFilters.category}
                  onChange={(e) => setLocalFilters({ ...localFilters, category: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-[#081b2f]"
                >
                  {uniqueCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'All' ? 'All Categories' : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Institution Type
                </label>
                <select
                  value={localFilters.institutionType}
                  onChange={(e) =>
                    setLocalFilters({ ...localFilters, institutionType: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-[#081b2f]"
                >
                  {uniqueInstitutionTypes.map((type) => (
                    <option key={type} value={type}>
                      {type === 'All' ? 'All Institution Types' : type}
                    </option>
                  ))}
                </select>
              </div>

              {hasFeatured && (
                <label className="flex items-center gap-2.5 pt-1 text-sm font-semibold text-[#081b2f]">
                  <input
                    type="checkbox"
                    checked={localFilters.featuredOnly}
                    onChange={(e) =>
                      setLocalFilters({ ...localFilters, featuredOnly: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0e3447]"
                  />
                  Featured colleges only
                </label>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onResetFilters();
                  onClose();
                }}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-[#081b2f]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyFilters(localFilters);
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

function Colleges() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const resultsTopRef = useRef(null);

  const [colleges, setColleges] = useState([]);
  const [shortlistIds, setShortlistIds] = useState(() => readShortlistIds());
  const [compareOpen, setCompareOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // URL-synced query & filters
  const searchQuery = searchParams.get('q') || '';
  const filters = useMemo(
    () => ({
      city: searchParams.get('district') || 'All',
      category: searchParams.get('category') || 'All',
      institutionType: searchParams.get('type') || 'All',
      featuredOnly: searchParams.get('featured') === '1',
    }),
    [searchParams]
  );
  const sortBy = searchParams.get('sort') || 'featured';
  const viewMode = searchParams.get('view') === 'list' ? 'list' : 'grid';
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
    document.title = 'Explore Colleges | LevelUp Education Consultancy';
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
    const fetchColleges = async () => {
      try {
        setLoading(true);
        const data = await getColleges();
        if (!active) return;
        const arr = Array.isArray(data) ? data : data?.results || [];
        setColleges(arr);
        setError(null);
      } catch {
        if (active) setError('Failed to load institutions directory.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchColleges();
    window.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, []);

  const hasFeaturedColleges = useMemo(
    () => colleges.some((c) => c.is_featured),
    [colleges]
  );

  const uniqueCities = useMemo(() => {
    const cities = new Set();
    colleges.forEach((c) => {
      if (c.location_city) cities.add(c.location_city);
    });
    const list = Array.from(cities);
    const priority = list
      .filter((c) => CITY_PRIORITY_ORDER.includes(c))
      .sort((a, b) => CITY_PRIORITY_ORDER.indexOf(a) - CITY_PRIORITY_ORDER.indexOf(b));
    const others = list.filter((c) => !CITY_PRIORITY_ORDER.includes(c)).sort();
    return ['All', ...priority, ...others];
  }, [colleges]);

  const quickDistricts = useMemo(
    () => uniqueCities.filter((c) => c !== 'All').slice(0, 9),
    [uniqueCities]
  );

  const uniqueCategories = useMemo(() => {
    const categories = new Set();
    colleges.forEach((c) => {
      if (Array.isArray(c.courses_offered_display)) {
        c.courses_offered_display.forEach((item) => {
          if (item && typeof item === 'string') categories.add(item);
        });
      } else if (typeof c.courses_offered === 'string' && c.courses_offered) {
        categories.add(c.courses_offered);
      } else if (typeof c.category === 'string' && c.category) {
        categories.add(c.category);
      }
    });
    return ['All', ...Array.from(categories).sort()];
  }, [colleges]);

  const uniqueInstitutionTypes = useMemo(() => {
    const types = new Set();
    colleges.forEach((c) => {
      if (c.institution_type) types.add(c.institution_type);
    });
    return ['All', ...Array.from(types).sort()];
  }, [colleges]);

  const filteredAndSortedColleges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = colleges.filter((college) => {
      const name = college.college_name || college.name || '';
      const city = college.location_city || '';
      const university = college.university || '';
      const aicteId = college.has_real_aicte_id ? college.aicte_id || '' : '';

      let matchesCategory = filters.category === 'All';
      if (!matchesCategory) {
        if (Array.isArray(college.courses_offered_display)) {
          matchesCategory = college.courses_offered_display.includes(filters.category);
        } else if (typeof college.courses_offered === 'string') {
          matchesCategory = college.courses_offered === filters.category;
        } else if (typeof college.category === 'string') {
          matchesCategory = college.category === filters.category;
        }
      }

      const matchesSearch =
        !q ||
        name.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q) ||
        university.toLowerCase().includes(q) ||
        (aicteId && aicteId.toLowerCase().includes(q));

      const matchesCity = filters.city === 'All' || city === filters.city;
      const matchesType =
        filters.institutionType === 'All' || college.institution_type === filters.institutionType;
      const matchesFeatured = !filters.featuredOnly || Boolean(college.is_featured);

      return matchesSearch && matchesCity && matchesCategory && matchesType && matchesFeatured;
    });

    filtered.sort((a, b) => {
      const nameA = a.college_name || a.name || '';
      const nameB = b.college_name || b.name || '';
      const cityA = a.location_city || '';
      const cityB = b.location_city || '';

      if (sortBy === 'name') return nameA.localeCompare(nameB);
      if (sortBy === 'courses') return (b.courses_count || 0) - (a.courses_count || 0);
      if (sortBy === 'intake') return (b.total_intake || 0) - (a.total_intake || 0);

      // Default: Featured first, then 9-district priority, then courses count
      if (Boolean(b.is_featured) !== Boolean(a.is_featured)) {
        return b.is_featured ? 1 : -1;
      }
      const pA = CITY_PRIORITY_ORDER.indexOf(cityA);
      const pB = CITY_PRIORITY_ORDER.indexOf(cityB);
      const rankA = pA === -1 ? 999 : pA;
      const rankB = pB === -1 ? 999 : pB;
      if (rankA !== rankB) return rankA - rankB;
      if ((b.courses_count || 0) !== (a.courses_count || 0)) {
        return (b.courses_count || 0) - (a.courses_count || 0);
      }
      return nameA.localeCompare(nameB);
    });

    return filtered;
  }, [colleges, searchQuery, filters, sortBy]);

  const shortlistedColleges = useMemo(() => {
    const byId = new Map(colleges.map((c) => [String(c.college_id || c.id), c]));
    return shortlistIds.map((id) => byId.get(id)).filter(Boolean);
  }, [colleges, shortlistIds]);

  const pageSize = isMobile ? 6 : 9;
  const totalPages = Math.max(1, Math.ceil(filteredAndSortedColleges.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedColleges = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSortedColleges.slice(start, start + pageSize);
  }, [filteredAndSortedColleges, safePage, pageSize]);

  const activeFilterCount =
    (filters.city !== 'All' ? 1 : 0) +
    (filters.category !== 'All' ? 1 : 0) +
    (filters.institutionType !== 'All' ? 1 : 0) +
    (filters.featuredOnly ? 1 : 0);

  const handlePageChange = (nextPage) => {
    updateParams({ page: nextPage <= 1 ? null : nextPage }, false);
    if (resultsTopRef.current) {
      resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleApplyNow = (college) => {
    navigate('/application-form', {
      state: {
        college: {
          college_id: college.college_id || college.id,
          college_name: college.college_name || college.name,
          location_city: college.location_city,
          location_state: college.location_state,
          university: college.university,
          institution_type: college.institution_type,
        },
        quotaType: 'management',
      },
    });
  };

  const handleToggleShortlist = (collegeId) => {
    setShortlistIds(toggleShortlistId(collegeId));
  };

  const clearAllFilters = () => {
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
  if (filters.city !== 'All') {
    activeChips.push({
      key: 'district',
      label: `District: ${filters.city}`,
      onRemove: () => updateParams({ district: '' }),
    });
  }
  if (filters.category !== 'All') {
    activeChips.push({
      key: 'category',
      label: `Stream: ${filters.category}`,
      onRemove: () => updateParams({ category: '' }),
    });
  }
  if (filters.institutionType !== 'All') {
    activeChips.push({
      key: 'type',
      label: `Type: ${filters.institutionType}`,
      onRemove: () => updateParams({ type: '' }),
    });
  }
  if (filters.featuredOnly) {
    activeChips.push({
      key: 'featured',
      label: 'Featured Only',
      onRemove: () => updateParams({ featured: '' }),
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Sculpted Dark Navy-Teal Directory Banner */}
        <section className="dark-sculpt-band rounded-3xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shadow-[var(--depth-lg)]">
          <div className="lg:col-span-7 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
              Tamil Nadu Institutions Directory
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              Explore Verified <span className="text-amber-300">Colleges</span>
            </h1>
            <p className="text-sm text-slate-200 max-w-2xl">
              Compare{' '}
              <strong className="text-white tabular-nums">
                {colleges.length ? colleges.length.toLocaleString() : '430+'}
              </strong>{' '}
              accredited institutions across our focused Tamil Nadu districts with affiliated university, fee range, and seat intake details.
            </p>
          </div>

          <div className="hidden md:block lg:col-span-5">
            <div className="relative h-32 rounded-2xl overflow-hidden border border-white/20 shadow-lg">
              <SafeImage
                src={campusImages.campus}
                alt="Modern Indian college campus library and courtyard"
                loading="eager"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#081b2f]/80 via-[#081b2f]/35 to-transparent" />
              <div className="absolute inset-y-0 left-4 flex flex-col justify-center text-white">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Focused Regional Coverage
                </span>
                <span className="text-base font-bold tabular-nums">
                  {uniqueCities.length > 1
                    ? `${uniqueCities.length - 1} Districts Covered`
                    : '9 Priority Districts'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Sticky Search & Filter Toolbar */}
        <section
          className="sticky top-[56px] sm:top-[72px] z-30 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-xl sm:rounded-2xl shadow-[var(--depth-sm)] p-2.5 sm:p-3.5 space-y-2"
          aria-label="Filter colleges"
        >
          {/* Row 1: Search + (Desktop Filters) + View toggle */}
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
                  placeholder="Search college, district, or university..."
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
                value={filters.city}
                onChange={(e) => updateParams({ district: e.target.value })}
                className="h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                {uniqueCities.map((city) => (
                  <option key={city} value={city}>
                    {city === 'All' ? 'All Districts' : city}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={filters.category}
                onChange={(e) => updateParams({ category: e.target.value })}
                className="h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                {uniqueCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by institution type"
                value={filters.institutionType}
                onChange={(e) => updateParams({ type: e.target.value })}
                className="h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                {uniqueInstitutionTypes.map((type) => (
                  <option key={type} value={type}>
                    {type === 'All' ? 'All Types' : type}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 md:flex md:col-span-3 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                className="md:hidden h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-[#081b2f] inline-flex items-center justify-center gap-1.5"
              >
                <FaFilter className="text-[#2459dc] text-[10px]" aria-hidden="true" />
                <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>

              <select
                aria-label="Sort colleges"
                value={sortBy}
                onChange={(e) => updateParams({ sort: e.target.value === 'featured' ? '' : e.target.value })}
                className="h-9 sm:h-10 px-2.5 rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50 text-[11px] sm:text-xs font-semibold text-[#081b2f] flex-1 min-w-0"
              >
                <option value="featured">Featured &amp; Popular</option>
                <option value="name">Name A-Z</option>
                <option value="courses">Most Courses</option>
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

          {/* Row 2: Quick District Pills (compact single-line scroll) */}
          {quickDistricts.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 no-scrollbar">
              <button
                type="button"
                onClick={() => updateParams({ district: '' })}
                className={`px-2.5 py-1 rounded-md text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                  filters.city === 'All'
                    ? 'bg-[#0e3447] text-amber-300'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({colleges.length})
              </button>
              {hasFeaturedColleges && (
                <button
                  type="button"
                  onClick={() => updateParams({ featured: filters.featuredOnly ? '' : '1' })}
                  className={`px-2.5 py-1 rounded-md text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
                    filters.featuredOnly
                      ? 'bg-amber-400 text-[#081b2f]'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <FaStar className="text-[9px]" aria-hidden="true" /> Featured
                </button>
              )}
              {quickDistricts.map((city) => {
                const active = filters.city === city;
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => updateParams({ district: active ? '' : city })}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#2459dc] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Results Count + Active Filter Chips + Shortlist Compare */}
        <div ref={resultsTopRef} className="scroll-mt-44 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-600 px-0.5">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="tabular-nums">
              Showing <strong className="text-[#081b2f]">{paginatedColleges.length}</strong> of{' '}
              <strong className="text-[#081b2f]">{filteredAndSortedColleges.length}</strong>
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
                onClick={clearAllFilters}
                className="text-[11px] font-bold text-[#081b2f] hover:text-[#2459dc]"
              >
                Clear all
              </button>
            )}
          </div>

          {shortlistedColleges.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="h-8 px-3 rounded-lg bg-[#081b2f] hover:bg-[#2459dc] text-amber-300 hover:text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors tabular-nums"
            >
              <FaBalanceScale aria-hidden="true" />
              Compare ({shortlistedColleges.length})
            </button>
          )}
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse"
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
        ) : filteredAndSortedColleges.length === 0 ? (
          <div className="corner-frame-card p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-600">
              No institutions match your current filters.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="min-h-[44px] px-5 rounded-xl bg-[#0e3447] text-white text-sm font-semibold"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <>
            <section
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-4'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
              }
            >
              {paginatedColleges.map((college) => {
                const collegeId = String(college.college_id || college.id);
                const collegeName = college.college_name || college.name;
                const categories = Array.isArray(college.courses_offered_display)
                  ? college.courses_offered_display
                  : [];
                const isSaved = shortlistIds.includes(collegeId);
                const detailPath = `/colleges/${encodeURIComponent(collegeId)}`;
                const theme = getInstitutionTheme(college.institution_type, college.is_featured);
                const courseCount = college.courses_count || categories.length || 0;
                const intakeDisplay = college.total_intake
                  ? college.total_intake.toLocaleString()
                  : '—';

                return (
                  <article
                    key={collegeId}
                    className={`bg-white rounded-2xl sm:rounded-3xl border shadow-[var(--depth-sm)] hover:shadow-[var(--depth-md)] transition-all overflow-hidden flex flex-col ${
                      college.is_featured
                        ? 'border-amber-300/80 ring-1 ring-amber-200/60'
                        : 'border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <div className={`h-1 sm:h-1.5 w-full shrink-0 ${theme.bar}`} />

                    <div
                      className={`p-3.5 sm:p-5 flex-1 flex ${
                        viewMode === 'list'
                          ? 'flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4'
                          : 'flex-col justify-between gap-3 sm:gap-4'
                      }`}
                    >
                      <div className="flex flex-col flex-1 min-w-0 gap-2.5 sm:gap-3">
                        {/* Header row: Monogram + badges + Bookmark */}
                        <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                          <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                            <CollegeMonogramCrest
                              name={collegeName}
                              shortName={college.short_name}
                              theme={theme}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                                {college.is_featured && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 sm:px-2 rounded-md bg-amber-100 text-amber-800 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                                    <FaStar className="text-[8px] sm:text-[9px]" aria-hidden="true" /> Featured
                                  </span>
                                )}
                                <span
                                  className={`px-1.5 py-0.5 sm:px-2 rounded-md text-[9px] sm:text-[10px] font-bold uppercase tracking-wider truncate max-w-[155px] sm:max-w-[180px] ${theme.chip}`}
                                >
                                  {college.institution_type || 'Institution'}
                                </span>
                                {college.women === 'Y' && (
                                  <span className="px-1.5 py-0.5 sm:px-2 rounded-md bg-pink-50 text-pink-700 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
                                    Women&apos;s
                                  </span>
                                )}
                                {college.minority === 'Y' && (
                                  <span className="px-1.5 py-0.5 sm:px-2 rounded-md bg-indigo-50 text-indigo-700 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
                                    Minority
                                  </span>
                                )}
                              </div>
                              <Link to={detailPath} className="group flex items-start gap-1">
                                <h2 className="text-[13.5px] sm:text-base font-extrabold text-[#081b2f] group-hover:text-[#2459dc] line-clamp-2 leading-snug transition-colors">
                                  {collegeName}
                                </h2>
                                <FaCheckCircle
                                  className="text-[#2459dc] text-[11px] sm:text-xs shrink-0 mt-0.5 sm:mt-1"
                                  aria-hidden="true"
                                />
                              </Link>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleShortlist(collegeId)}
                            aria-pressed={isSaved}
                            aria-label={
                              isSaved
                                ? `Remove ${collegeName} from shortlist`
                                : `Save ${collegeName} to shortlist`
                            }
                            title={isSaved ? 'Saved to shortlist' : 'Shortlist for comparison'}
                            className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                              isSaved
                                ? 'bg-amber-50 border-amber-300 text-amber-600'
                                : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-[#0e3447] hover:text-[#0e3447]'
                            }`}
                          >
                            {isSaved ? (
                              <FaBookmark className="text-[11px] sm:text-xs" aria-hidden="true" />
                            ) : (
                              <FaRegBookmark className="text-[11px] sm:text-xs" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {/* Location & University */}
                        <div className="space-y-1 text-[11px] sm:text-xs">
                          <div className="flex items-center gap-1.5 text-slate-600 font-medium">
                            <FaMapMarkerAlt className="text-[#2459dc] text-[10px] sm:text-[11px] shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {college.location_city || 'District'},{' '}
                              {college.location_state || 'Tamil Nadu'}
                            </span>
                          </div>
                          {college.university && (
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <FaUniversity className="text-slate-400 text-[9px] sm:text-[10px] shrink-0" aria-hidden="true" />
                              <span className="truncate">{college.university}</span>
                            </div>
                          )}
                        </div>

                        {/* Stream chips */}
                        {categories.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                            {categories.slice(0, 3).map((cat) => (
                              <span
                                key={cat}
                                className="px-1.5 py-0.5 sm:px-2 rounded-md bg-slate-50 border border-slate-200/80 text-[10px] sm:text-[11px] font-semibold text-slate-600"
                              >
                                {cat}
                              </span>
                            ))}
                            {categories.length > 3 && (
                              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400">
                                +{categories.length - 3} more
                              </span>
                            )}
                          </div>
                        )}

                        {/* Stats strip (Grid view) */}
                        {viewMode === 'grid' && (
                          <div className="mt-auto pt-2.5 sm:pt-3 border-t border-slate-100 space-y-1.5 sm:space-y-2">
                            <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs tabular-nums">
                              <div className="rounded-lg sm:rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-1.5 min-w-0">
                                <FaBookOpen className="text-[10px] sm:text-[11px] text-[#2459dc] shrink-0" aria-hidden="true" />
                                <span className="text-slate-500 truncate">Courses</span>
                                <strong className="text-[#081b2f] ml-auto">{courseCount}</strong>
                              </div>
                              <div className="rounded-lg sm:rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-1.5 min-w-0">
                                <FaUsers className="text-[10px] sm:text-[11px] text-[#0e3447] shrink-0" aria-hidden="true" />
                                <span className="text-slate-500 truncate">Intake</span>
                                <strong className="text-[#081b2f] ml-auto">{intakeDisplay}</strong>
                              </div>
                            </div>

                            {college.fees_range && (
                              <p className="text-[11px] sm:text-xs font-bold text-emerald-700 inline-flex items-center gap-1 tabular-nums">
                                <FaRupeeSign className="text-[9px] sm:text-[10px]" aria-hidden="true" />
                                <span>{college.fees_range}</span>
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Footer / Right column */}
                      {viewMode === 'list' ? (
                        <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 md:w-auto shrink-0 border-t md:border-t-0 md:border-l border-slate-100 pt-2.5 md:pt-0 md:pl-5">
                          <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 text-[11px] sm:text-xs tabular-nums shrink-0">
                            <div>
                              <p className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                                Courses
                              </p>
                              <p className="text-xs sm:text-sm font-extrabold text-[#081b2f]">{courseCount}</p>
                            </div>
                            <div>
                              <p className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                                Intake
                              </p>
                              <p className="text-xs sm:text-sm font-extrabold text-[#081b2f]">{intakeDisplay}</p>
                            </div>
                            {college.fees_range && (
                              <div className="text-right sm:text-left">
                                <p className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                                  Fees
                                </p>
                                <p className="text-[11px] sm:text-xs font-bold text-emerald-700 inline-flex items-center gap-0.5">
                                  <FaRupeeSign className="text-[9px]" aria-hidden="true" />
                                  {college.fees_range}
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:w-52 shrink-0">
                            <Link
                              to={detailPath}
                              className="flex-1 min-h-[34px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg sm:rounded-xl border border-slate-200 hover:border-[#0e3447] text-[11px] sm:text-xs font-bold text-[#081b2f] flex items-center justify-center transition-colors whitespace-nowrap"
                            >
                              View Profile
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleApplyNow(college)}
                              className="flex-1 min-h-[34px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-[11px] sm:text-xs font-bold text-white flex items-center justify-center transition-colors whitespace-nowrap"
                            >
                              Apply Now
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 items-center gap-2 pt-0.5">
                          <Link
                            to={detailPath}
                            className="min-h-[34px] sm:min-h-[40px] px-2 rounded-lg sm:rounded-xl border border-slate-200 hover:border-[#0e3447] text-[11px] sm:text-xs font-bold text-[#081b2f] flex items-center justify-center transition-colors whitespace-nowrap"
                          >
                            View Profile
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleApplyNow(college)}
                            className="min-h-[34px] sm:min-h-[40px] px-2 rounded-lg sm:rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-[11px] sm:text-xs font-bold text-white flex items-center justify-center transition-colors whitespace-nowrap"
                          >
                            Apply Now
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              ariaLabel="Colleges pagination"
            />
          </>
        )}
      </main>

      {/* Sticky Compare Bar when 2+ colleges saved */}
      {shortlistedColleges.length >= 2 && !compareOpen && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 no-print">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="min-h-[44px] px-5 rounded-full bg-[#081b2f] hover:bg-[#2459dc] text-white border border-amber-400/50 shadow-[0_12px_28px_-6px_rgba(8,27,47,0.55)] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors tabular-nums"
          >
            <FaBalanceScale className="text-amber-300" aria-hidden="true" />
            Compare {Math.min(shortlistedColleges.length, MAX_COMPARE_COLLEGES)} Colleges
          </button>
        </div>
      )}

      <CompareModal
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        colleges={shortlistedColleges.slice(0, MAX_COMPARE_COLLEGES)}
        onRemove={handleToggleShortlist}
        onClear={() => {
          writeShortlistIds([]);
          setShortlistIds([]);
          setCompareOpen(false);
        }}
        onApply={handleApplyNow}
      />

      <MobileFilterSheet
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        filters={filters}
        onApplyFilters={(next) =>
          updateParams({
            district: next.city,
            category: next.category,
            type: next.institutionType,
            featured: next.featuredOnly ? '1' : '',
          })
        }
        onResetFilters={clearAllFilters}
        uniqueCities={uniqueCities}
        uniqueCategories={uniqueCategories}
        uniqueInstitutionTypes={uniqueInstitutionTypes}
        hasFeatured={hasFeaturedColleges}
      />

      <Footer />
    </div>
  );
}

export default Colleges;