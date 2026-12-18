import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { getCourses, getColleges } from '../services/api';
import { campusImages } from '../data/campusImages';
import {
  FaSearch,
  FaTh,
  FaBars,
  FaChevronLeft,
  FaChevronRight,
  FaBookOpen,
} from 'react-icons/fa';

function getDegreeTypeDisplay(degreeType) {
  const display = {
    ug: 'UG',
    pg: 'PG',
    diploma: 'Diploma',
    phd: 'PhD',
    integrated: 'Integrated',
  };
  return display[degreeType?.toLowerCase()] || degreeType || 'UG';
}

function Courses() {
  const navigate = useNavigate();
  const resultsTopRef = useRef(null);

  const [courses, setCourses] = useState([]);
  const [collegesMap, setCollegesMap] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({ degreeType: 'All', category: 'All' });
  const [sortBy, setSortBy] = useState('name');
  const [viewMode, setViewMode] = useState('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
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

  const filteredAndSortedCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = courses.filter((c) => {
      const name = c.course_name || '';
      const code = c.course_code || '';
      const collegeInfo = collegesMap[String(c.college)];
      const college = collegeInfo?.name || '';
      const city = collegeInfo?.city || '';
      const category = c.category_display || c.category || '';

      const matchesSearch =
        !q ||
        name.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q) ||
        college.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q);

      const matchesDegree =
        filters.degreeType === 'All' ||
        (c.degree_type && c.degree_type.toLowerCase() === filters.degreeType.toLowerCase());

      const matchesCategory = filters.category === 'All' || category === filters.category;

      return matchesSearch && matchesDegree && matchesCategory;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'intake') {
        return (parseInt(b.intake, 10) || 0) - (parseInt(a.intake, 10) || 0);
      }
      return (a.course_name || '').localeCompare(b.course_name || '');
    });

    return filtered;
  }, [courses, collegesMap, searchQuery, filters, sortBy]);

  const pageSize = isMobile ? 6 : 12;
  const totalPages = Math.max(1, Math.ceil(filteredAndSortedCourses.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filters, sortBy, pageSize]);

  const paginatedCourses = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSortedCourses.slice(start, start + pageSize);
  }, [filteredAndSortedCourses, safePage, pageSize]);

  const handlePageChange = (nextPage) => {
    setCurrentPage(nextPage);
    if (resultsTopRef.current) {
      resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleViewCollege = (collegeId) => {
    navigate(`/colleges/${collegeId}`);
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
    setSearchQuery('');
    setFilters({ degreeType: 'All', category: 'All' });
  };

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
                {courses.length ? courses.length.toLocaleString() : '5,000+'}
              </strong>{' '}
              UG, PG, and diploma specialisations across affiliated Tamil Nadu institutions.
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

        {/* Preserved Sticky Search & Filter Bar */}
        <section className="sticky top-[56px] sm:top-[64px] z-30 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-[var(--depth-md)] p-3 sm:p-4 space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
            <div className="md:col-span-4 relative">
              <FaSearch
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search course, code, college, or district..."
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-[#081b2f] placeholder:text-slate-400"
              />
            </div>

            <div className="md:col-span-5 grid grid-cols-2 gap-2">
              <select
                aria-label="Filter by degree level"
                value={filters.degreeType}
                onChange={(e) => setFilters({ ...filters, degreeType: e.target.value })}
                className="h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                <option value="All">All Degree Types</option>
                {uniqueDegreeTypes.map((deg) => (
                  <option key={deg.code} value={deg.code}>
                    {deg.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by discipline category"
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                className="h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                {uniqueCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex items-center gap-2">
              <select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1 h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#081b2f]"
              >
                <option value="name">Sort: Name A-Z</option>
                <option value="intake">Sort: Highest Intake</option>
              </select>

              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
                <button
                  type="button"
                  aria-label="Grid view"
                  onClick={() => setViewMode('grid')}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs transition-colors ${
                    viewMode === 'grid' ? 'bg-white text-[#0e3447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <FaTh />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  onClick={() => setViewMode('list')}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs transition-colors ${
                    viewMode === 'list' ? 'bg-white text-[#0e3447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <FaBars />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
            <span className="tabular-nums">
              Showing <strong className="text-[#081b2f]">{paginatedCourses.length}</strong> on page{' '}
              <strong className="text-[#081b2f]">{safePage}</strong> of{' '}
              <strong className="text-[#081b2f]">{totalPages}</strong> (
              <strong className="text-[#081b2f]">{filteredAndSortedCourses.length.toLocaleString()}</strong> total)
            </span>

            {(filters.degreeType !== 'All' || filters.category !== 'All' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-[#2459dc] hover:text-[#081b2f]"
              >
                Clear filters
              </button>
            )}
          </div>
        </section>

        {/* Results */}
        <div ref={resultsTopRef} className="scroll-mt-44" />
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
        ) : filteredAndSortedCourses.length === 0 ? (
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
        ) : (
          <>
            <section
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-3.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
              }
            >
              {paginatedCourses.map((course, idx) => {
                const college = collegesMap[String(course.college)];
                const collegeTitle =
                  college?.name || course.college_details?.college_name || 'Institution';
                const city = college?.city || course.college_details?.location_city || '';
                const degreeText =
                  course.degree_type_display || getDegreeTypeDisplay(course.degree_type);
                const categoryText = course.category_display || course.category || 'General';

                return (
                  <article
                    key={course.course_id || idx}
                    className={`corner-frame-card p-5 flex ${
                      viewMode === 'list'
                        ? 'flex-col sm:flex-row sm:items-center justify-between gap-4'
                        : 'flex-col justify-between gap-4'
                    }`}
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#2459dc] truncate">
                          {degreeText}
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-slate-500">{categoryText}</span>
                        </div>
                        <span className="w-8 h-8 rounded-xl bg-[#0e3447] text-amber-300 flex items-center justify-center text-xs shrink-0">
                          <FaBookOpen aria-hidden="true" />
                        </span>
                      </div>

                      <h2 className="text-base font-extrabold text-[#081b2f] line-clamp-2 leading-snug">
                        {course.course_name}
                      </h2>

                      <p className="text-xs text-slate-600 line-clamp-1">
                        {collegeTitle}
                        {city ? ` · ${city}` : ''}
                      </p>

                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                        <span>
                          Intake: <strong className="text-[#081b2f]">{course.intake || '—'}</strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <span>
                          Shift: <strong className="text-[#081b2f]">{course.shift || '1st Shift'}</strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-medium text-slate-500">
                          {course.availability || 'FULL TIME'}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`flex items-center gap-2 ${
                        viewMode === 'list' ? 'sm:w-64 shrink-0' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleViewCollege(course.college)}
                        className="flex-1 min-h-[42px] rounded-xl border border-slate-200 hover:border-[#0e3447] text-xs font-bold text-[#081b2f] transition-colors"
                      >
                        View College
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyNow(course)}
                        className="flex-1 min-h-[42px] rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-xs font-bold text-white transition-colors"
                      >
                        Apply Now
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                aria-label="Courses pagination"
                className="flex items-center justify-between gap-3 pt-2"
              >
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => handlePageChange(safePage - 1)}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-[#081b2f] disabled:opacity-45 inline-flex items-center gap-1.5 shadow-sm"
                >
                  <FaChevronLeft className="text-xs" aria-hidden="true" /> Previous
                </button>

                <span className="text-xs sm:text-sm font-semibold text-slate-600 tabular-nums">
                  Page <strong className="text-[#081b2f]">{safePage}</strong> of{' '}
                  <strong className="text-[#081b2f]">{totalPages}</strong>
                </span>

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => handlePageChange(safePage + 1)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0e3447] text-white text-xs sm:text-sm font-semibold disabled:opacity-45 inline-flex items-center gap-1.5 shadow-sm"
                >
                  Next <FaChevronRight className="text-xs" aria-hidden="true" />
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default Courses;