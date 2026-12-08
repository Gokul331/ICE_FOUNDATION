import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { getCourses, getColleges } from "../services/api";
import "../styles/courses.css";

/* ── animation helpers ── */
function SectionReveal({ children, className, delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-50px" }}
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0, transition: { delay, duration: 0.5 } }
      }}
    >
      {children}
    </motion.div>
  );
}

function Courses() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [collegesMap, setCollegesMap] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({ degreeType: "All", category: "All" });
  const [sortBy, setSortBy] = useState("name");
  const [viewMode, setViewMode] = useState("grid");
  const [visibleCount, setVisibleCount] = useState(24);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Get unique categories from courses
  const uniqueCategories = useMemo(() => {
    const categories = new Set();
    courses.forEach(course => {
      if (course.category_display) categories.add(course.category_display);
      else if (course.category) categories.add(course.category);
    });
    return ["All", ...Array.from(categories).sort()];
  }, [courses]);

  // Get unique degree types dynamically from API courses
  const uniqueDegreeTypes = useMemo(() => {
    const map = new Map();
    courses.forEach(course => {
      if (course.degree_type && !map.has(course.degree_type)) {
        map.set(course.degree_type, course.degree_type_display || course.degree_type.toUpperCase());
      }
    });
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [courses]);

  useEffect(() => {
    setVisibleCount(24);
  }, [searchQuery, filters, sortBy]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [coursesData, collegesData] = await Promise.all([getCourses(), getColleges()]);

        const coursesArray = Array.isArray(coursesData) ? coursesData : (coursesData.results || []);
        const collegesArray = Array.isArray(collegesData) ? collegesData : (collegesData.results || []);

        const collegeMap = {};
        collegesArray.forEach(c => {
          collegeMap[String(c.college_id)] = {
            name: c.college_name,
            city: c.location_city,
            state: c.location_state,
            university: c.university,
            institution_type: c.institution_type,
            banner: c.banner_image
          };
        });

        setCollegesMap(collegeMap);
        setCourses(coursesArray);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load courses");
        setLoading(false);
      }
    };
    fetchData();
    window.scrollTo(0, 0);
  }, []);

  const handleViewCollege = (collegeId) => {
    navigate(`/colleges/${collegeId}`);
  };

  const handleApplyNow = (course) => {
    const college = collegesMap[String(course.college)];
    const collegeData = {
      college_id: course.college,
      college_name: college?.name || course.college_details?.college_name || "Institution",
      location_city: college?.city || course.college_details?.location_city,
      location_state: college?.state || course.college_details?.location_state,
      university: college?.university,
      institution_type: college?.institution_type,
    };
    navigate("/application-form", { state: { college: collegeData, course } });
  };

  const getDegreeTypeDisplay = (degreeType) => {
    const display = {
      'ug': 'UG',
      'pg': 'PG',
      'diploma': 'Diploma',
      'phd': 'PhD',
      'integrated': 'Integrated'
    };
    return display[degreeType?.toLowerCase()] || degreeType || 'UG';
  };

  const filteredAndSortedCourses = useMemo(() => {
    let filtered = courses.filter(c => {
      const name = c.course_name || "";
      const code = c.course_code || "";
      const collegeInfo = collegesMap[String(c.college)];
      const college = collegeInfo?.name || "";
      const city = collegeInfo?.city || "";
      const category = c.category_display || c.category || "";

      const q = searchQuery.toLowerCase();
      const matchesSearch = searchQuery === "" ||
        name.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q) ||
        college.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q);

      const matchesDegreeType = filters.degreeType === "All" ||
        (c.degree_type && c.degree_type.toLowerCase() === filters.degreeType.toLowerCase());

      const matchesCategory = filters.category === "All" ||
        category === filters.category;

      return matchesSearch && matchesDegreeType && matchesCategory;
    });

    filtered.sort((a, b) => {
      const nameA = a.course_name || "";
      const nameB = b.course_name || "";
      return sortBy === "name" ? nameA.localeCompare(nameB) : 0;
    });

    return filtered;
  }, [courses, collegesMap, searchQuery, filters, sortBy]);

  return (
    <div className="courses-page">
      <Navbar />

      {/* ── HERO ── */}
      <section className="courses-hero">
        <div className="hero-bg-pattern" />
        <div className="container">
          <motion.div
            className="courses-hero-content"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="section-label-premium">
              <span className="label-dot" />
              Academic Programs
            </div>
            <h1>Your Future <span className="title-highlight">Starts Here</span></h1>
            <p>Browse through specialized programs designed to empower your career journey.</p>
          </motion.div>
        </div>
      </section>

      {/* ── FILTERS ── */}
      <div className="filters-sticky-bar">
        <div className="container">
          <div className="filters-layout">

            {/* Sticky search box */}
            <div className="sticky-search-box">
              <svg className="sticky-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="text"
                className="sticky-search-input"
                placeholder="Search courses, course code, or college..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filter-chips">
              <select
                className="filter-select"
                value={filters.degreeType}
                onChange={(e) => setFilters({ ...filters, degreeType: e.target.value })}
              >
                <option value="All">All Degree Types</option>
                {uniqueDegreeTypes.map(deg => (
                  <option key={deg.code} value={deg.code}>{deg.name}</option>
                ))}
              </select>

              <select
                className="filter-select"
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              >
                {uniqueCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="sort-view-controls">
              <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="name">Sort: A-Z</option>
              </select>
              <div className="view-toggle">
                <button className={`vt-btn ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>
                </button>
                <button className={`vt-btn ${viewMode === "list" ? "active" : ""}`} onClick={() => setViewMode("list")}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* ── RESULTS ── */}
      <section className="results-section">
        <div className="container">
          {loading ? (
            <div className="loading-grid">
              {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="skeleton-card" />)}
            </div>
          ) : error ? (
            <div className="error-state">
              <h3>{error}</h3>
              <button onClick={() => window.location.reload()} className="btn-dark">Try Again</button>
            </div>
          ) : (
            <>
              <div className="results-count">
                Showing <strong>{Math.min(visibleCount, filteredAndSortedCourses.length)}</strong> of{" "}
                <strong>{filteredAndSortedCourses.length}</strong> programmes matching your criteria
              </div>

              <div className={`courses-${viewMode}`}>
                {filteredAndSortedCourses.slice(0, visibleCount).map((course, i) => (
                  <SectionReveal key={course.course_id || i} className="course-card-wrapper" delay={i % 6 * 0.05}>
                    <div className="course-card-premium">
                      <div className="course-card-top">
                        <div className="course-badge">{course.degree_type_display || getDegreeTypeDisplay(course.degree_type)}</div>
                        <h3 className="course-name">{course.course_name}</h3>
                        <p className="course-clg">
                          {collegesMap[String(course.college)]?.name || "Institution"}
                          {collegesMap[String(course.college)]?.city ? ` · ${collegesMap[String(course.college)].city}` : ""}
                        </p>
                      </div>

                      <div className="course-card-meta">
                        <div className="c-meta-item">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" /><circle cx="12" cy="12" r="3" /></svg>
                          {course.category_display || course.category || "Engineering"}
                        </div>
                        <div className="c-meta-item">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
                          {course.availability || "FULL TIME"}
                        </div>
                      </div>

                      <div className="course-card-fees">
                        <div className="fee-box">
                          <span className="fee-label">Intake</span>
                          <span className="fee-val">{course.intake || "-"}</span>
                        </div>
                        <div className="fee-box">
                          <span className="fee-label">Shift</span>
                          <span className="fee-val">{course.shift || "1st Shift"}</span>
                        </div>
                      </div>

                      <div className="course-card-actions">
                        <button className="btn-view-clg" onClick={() => handleViewCollege(course.college)}>View College</button>
                        <button className="btn-apply-now" onClick={() => handleApplyNow(course)}>Apply Now</button>
                      </div>
                    </div>
                  </SectionReveal>
                ))}
              </div>

              {visibleCount < filteredAndSortedCourses.length && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: "32px" }}>
                  <button
                    className="btn-dark"
                    onClick={() => setVisibleCount((prev) => prev + 24)}
                    style={{ padding: "12px 28px", borderRadius: "999px", cursor: "pointer" }}
                  >
                    Load More Programmes ({filteredAndSortedCourses.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default Courses;