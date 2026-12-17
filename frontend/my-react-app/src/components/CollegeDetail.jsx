import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  getCollegeDetail,
  getCollegeCourses,
} from "../services/api";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { campusImages } from "../data/campusImages";
import "../styles/collegedetails.css";

// Icons
const LocationIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const BuildingIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <line x1="8" y1="6" x2="16" y2="6" />
    <line x1="8" y1="10" x2="16" y2="10" />
    <line x1="8" y1="14" x2="12" y2="14" />
  </svg>
);

const BookIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const ShieldCheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </svg>
);

const UsersIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const GraduationIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
);

const MailIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="M22 7l-10 7L2 7" />
  </svg>
);

const CloseIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

// Lightbox Component
const Lightbox = ({ images, currentIndex, onClose, onPrev, onNext }) => {
  if (!images.length) return null;

  return (
    <div className="gallery-lightbox" onClick={onClose}>
      <button className="lightbox-close" onClick={onClose} aria-label="Close gallery">
        <CloseIcon />
      </button>
      <button className="lightbox-prev" onClick={(e) => { e.stopPropagation(); onPrev(); }} aria-label="Previous image">
        ‹
      </button>
      <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
        <img src={images[currentIndex]} alt={`Gallery ${currentIndex + 1}`} />
        <div className="lightbox-counter">
          {currentIndex + 1} / {images.length}
        </div>
      </div>
      <button className="lightbox-next" onClick={(e) => { e.stopPropagation(); onNext(); }} aria-label="Next image">
        ›
      </button>
    </div>
  );
};

function CollegeDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [college, setCollege] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [activeCategory, setActiveCategory] = useState(null);

  // Gallery state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setCoursesLoading(true);
        setCoursesError(null);
        setActiveCategory(null);

        try {
          const collegeData = await getCollegeDetail(id);
          setCollege(collegeData);
        } catch (err) {
          console.error("Error fetching college:", err);
          setCollege({
            college_name: "College Details Unavailable",
            short_name: "N/A",
            location_city: "N/A",
            location_state: "N/A",
            location_pincode: "N/A",
            address: "Address information not available",
            all_images: [],
            college_images: [],
            campus_images: [],
            banner_image: null,
          });
        }

        try {
          const coursesData = await getCollegeCourses(id);
          if (coursesData && Array.isArray(coursesData) && coursesData.length > 0) {
            setCourses(coursesData);
            setCoursesError(null);
          } else {
            setCourses([]);
            setCoursesError("No courses available for this college");
          }
        } catch (err) {
          console.error("Error fetching courses:", err);
          setCourses([]);
          setCoursesError("Unable to load courses. Please try again later.");
        } finally {
          setCoursesLoading(false);
        }

        setLoading(false);
      } catch (err) {
        console.error("Error:", err);
        setLoading(false);
        setCoursesLoading(false);
      }
    };

    fetchData();
    window.scrollTo(0, 0);
  }, [id]);

  // Set active category when courses change
  useEffect(() => {
    if (courses.length > 0) {
      const grouped = {};
      courses.forEach(course => {
        const cat = course.category_display || course.category || course.program_category || "General";
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(course);
      });
      const categories = Object.keys(grouped);
      if (categories.length > 0 && (!activeCategory || !grouped[activeCategory])) {
        setActiveCategory(categories[0]);
      }
    }
  }, [courses, activeCategory]);

  const handleApplyNow = (course) => {
    navigate("/application-form", { state: { college, course } });
  };

  const getDurationText = (degreeType) => {
    switch (degreeType?.toLowerCase()) {
      case 'ug': return '3 - 4 Years';
      case 'pg': return '2 Years';
      case 'diploma': return '3 Years';
      case 'post_diploma': return '1 - 2 Years';
      case 'pg_diploma': return '1 - 2 Years';
      case 'pg_certificate': return '1 Year';
      case 'integrated': return '5 Years';
      default: return 'Full Time';
    }
  };

  const groupedCourses = {};
  courses.forEach(course => {
    const category = course.category_display || course.category || course.program_category || "General";
    if (!groupedCourses[category]) groupedCourses[category] = [];
    groupedCourses[category].push(course);
  });

  const categories = Object.keys(groupedCourses);
  const currentCourses = groupedCourses[activeCategory] || [];

  const getAllGalleryImages = () => {
    const images = [];
    if (college?.college_images && Array.isArray(college.college_images)) {
      images.push(...college.college_images);
    }
    if (college?.campus_images && Array.isArray(college.campus_images)) {
      images.push(...college.campus_images);
    }
    if (college?.banner_image) {
      images.unshift(college.banner_image);
    }
    return images;
  };

  const galleryImages = getAllGalleryImages();
  const hasGallery = galleryImages.length > 0;

  const openLightbox = (index) => {
    setCurrentImageIndex(index);
    setLightboxOpen(true);
    document.body.style.overflow = 'hidden';
  };

  const closeLightbox = () => {
    setLightboxOpen(false);
    document.body.style.overflow = 'unset';
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev === 0 ? galleryImages.length - 1 : prev - 1));
  };

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev === galleryImages.length - 1 ? 0 : prev + 1));
  };

  const jumpToTab = (tabName, categoryName = null) => {
    setActiveTab(tabName);
    if (categoryName) setActiveCategory(categoryName);
    const tabsEl = document.getElementById("college-tabs-section");
    if (tabsEl) {
      tabsEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner" />
    </div>
  );

  const displayCollege = college || {
    college_name: "College Details",
    short_name: "N/A",
    location_city: "N/A",
    location_state: "N/A",
    location_pincode: "N/A",
  };

  const campusImage =
    displayCollege.banner_image ||
    (Array.isArray(displayCollege.college_images) && displayCollege.college_images[0]) ||
    (Array.isArray(displayCollege.campus_images) && displayCollege.campus_images[0]) ||
    campusImages.detailFallback;

  const programmeNames = Array.isArray(displayCollege.courses_offered_display)
    ? displayCollege.courses_offered_display
    : [];

  return (
    <div className="college-detail-page cd-profile-page">
      <Navbar />

      {/* ── REFERENCE-STYLE PROFILE SHELL ── */}
      <main className="cd-profile-shell">
        <div className="cd-profile-card">
          {/* Campus banner */}
          <div className="cd-cover-banner">
            <img
              src={campusImage}
              alt={`${displayCollege.college_name} campus`}
              onError={(event) => {
                if (!event.currentTarget.dataset.fallbackApplied) {
                  event.currentTarget.dataset.fallbackApplied = "true";
                  event.currentTarget.src = campusImages.detailFallback;
                } else {
                  event.currentTarget.hidden = true;
                }
              }}
            />
            <div className="cd-cover-gradient" />

            <div className="cd-cover-top-bar">
              <div className="cd-cover-pills-left">
                <Link to="/colleges" className="cd-glass-pill cd-glass-link">
                  <span aria-hidden="true">←</span> All colleges
                </Link>
                <span className="cd-glass-pill">
                  <BuildingIcon /> {displayCollege.institution_type || "Institution"}
                </span>
                <span className="cd-glass-pill">
                  <span className="cd-live-dot" aria-hidden="true" /> Campus profile
                </span>
              </div>
            </div>
          </div>

          {/* Overlapping Crest / Monogram */}
          <div className="cd-profile-body">
            <div className="cd-crest-row">
              <div className="cd-crest-avatar" aria-hidden="true">
                <span>{displayCollege.short_name?.slice(0, 3) || "CL"}</span>
              </div>
              <span className="cd-cover-tag-inline">Discover your next step</span>
            </div>

            {/* 2-Column Profile Header (Left: Identity + Description + Category Pills | Right: Quick Info Rows) */}
            <div className="cd-header-grid">
              <div className="cd-header-left">
                <div className="cd-title-row">
                  <h1>{displayCollege.college_name}</h1>
                </div>
                <p className="cd-tagline">
                  {displayCollege.university || `${displayCollege.location_city}, ${displayCollege.location_state}`}
                </p>

                {programmeNames.length > 0 ? (
                  <>
                    <span className="cd-category-label">Programmes offered</span>
                    <div className="cd-category-pills">
                      {programmeNames.map((programme, idx) => (
                        <button
                          type="button"
                          key={programme}
                          className={`cd-cat-pill ${idx === 0 ? "cd-cat-pill--primary" : ""}`}
                          onClick={() => jumpToTab("courses", programme)}
                        >
                          {programme}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="college-programme-empty">Programme categories are not listed yet.</p>
                )}
              </div>

              {/* Right Column Info Rows with Chevrons */}
              <div className="cd-header-right">
                <div className="cd-info-row-item">
                  <span className="cd-info-row-icon"><BuildingIcon /></span>
                  <div className="cd-info-row-text">
                    <strong>{displayCollege.short_name || displayCollege.aicte_id || "N/A"}</strong>
                    <span>Code</span>
                  </div>
                </div>

                <div className="cd-info-row-item">
                  <span className="cd-info-row-icon"><LocationIcon /></span>
                  <div className="cd-info-row-text">
                    <strong>
                      {displayCollege.location_city}, {displayCollege.location_state}
                      {displayCollege.location_pincode ? ` - ${displayCollege.location_pincode}` : ""}
                    </strong>
                    <span>District &amp; State</span>
                  </div>
                  <ChevronRightIcon />
                </div>

                <div className="cd-info-row-item">
                  <span className="cd-info-row-icon"><GraduationIcon /></span>
                  <div className="cd-info-row-text">
                    <strong>{displayCollege.university || "Not listed"}</strong>
                    <span>Affiliated University</span>
                  </div>
                  <ChevronRightIcon />
                </div>

                <div className="cd-info-row-item">
                  <span className="cd-info-row-icon"><ShieldCheckIcon /></span>
                  <div className="cd-info-row-text">
                    <strong>AICTE ID: {displayCollege.aicte_id || "Not listed"}</strong>
                    <span>Institution Type: {displayCollege.institution_type || "Institution"}</span>
                  </div>
                  <ChevronRightIcon />
                </div>

                <div className="cd-info-row-item">
                  <span className="cd-info-row-icon"><UsersIcon /></span>
                  <div className="cd-info-row-text">
                    <strong>
                        Women&apos;s Institution: {displayCollege.women === "Y" ? "Yes" : "No"} · Minority Institution: {displayCollege.minority === "Y" ? "Yes" : "No"}
                    </strong>
                    <span>Total Courses: {courses.length} · Total Intake: {displayCollege.total_intake || "N/A"}</span>
                  </div>
                  <ChevronRightIcon />
                </div>
              </div>
            </div>

            {/* Quick Action Bar */}
            <div className="cd-quick-actions-bar">
              <button type="button" className="cd-quick-action-btn" onClick={() => jumpToTab("courses")}>
                <BookIcon />
                <span>
                  <strong>Explore courses</strong>
                  <small>{courses.length} Courses</small>
                </span>
              </button>
              <Link to="/contact" className="cd-quick-action-btn">
                <MailIcon />
                <span>
                  <strong>Contact admissions</strong>
                </span>
              </Link>
              <button
                type="button"
                className="cd-quick-action-primary"
                onClick={() => courses.length > 0 && handleApplyNow(courses[0])}
                disabled={courses.length === 0}
              >
                <span>
                  <strong>{courses.length > 0 ? "Apply Now" : "No courses listed"}</strong>
                  <small>Personalized admission guidance</small>
                </span>
                <ChevronRightIcon />
              </button>
            </div>
          </div>
        </div>

        {/* ── INTERACTIVE TABS SECTION (Overview / Courses / Gallery) ── */}
        <div className="tabs-container cd-tabs-bar" id="college-tabs-section">
          <div className="container">
            <div className="tabs-nav">
              <button
                className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                Overview
              </button>
              <button
                className={`tab-btn ${activeTab === 'courses' ? 'active' : ''}`}
                onClick={() => setActiveTab('courses')}
              >
                Courses
              </button>
              <button
                className={`tab-btn ${activeTab === 'gallery' ? 'active' : ''}`}
                onClick={() => setActiveTab('gallery')}
              >
                Gallery {hasGallery && `(${galleryImages.length})`}
              </button>
            </div>
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <section className="overview-section">
            <div className="container">
              <div className="college-overview-grid">
                <div className="college-overview-main">
                  <article className="overview-card">
                    <div className="section-header">
                      <BookIcon />
                      <h2>About the Institution</h2>
                    </div>
                    <p className="overview-text">
                      {displayCollege.address || `${displayCollege.college_name} is located in ${displayCollege.location_city}, ${displayCollege.location_state}. The institution is committed to providing quality education and fostering academic excellence.`}
                    </p>
                  </article>
                </div>

                <aside className="college-profile-aside">
                  <section className="college-admission-card">
                    <span className="college-admission-eyebrow">Need a hand?</span>
                    <h2>Plan your next step with LevelUp.</h2>
                    <p>Get help understanding courses and the application process.</p>
                    <Link to="/contact" className="college-admission-link">
                      Talk to admissions <ChevronRightIcon />
                    </Link>
                  </section>
                </aside>
              </div>
            </div>
          </section>
        )}

        {/* Courses Tab */}
        {activeTab === 'courses' && (
          <section className="courses-section">
            <div className="container">
              {coursesLoading && (
                <div className="courses-loading">
                  <div className="spinner"></div>
                  <p>Loading courses...</p>
                </div>
              )}

              {coursesError && !coursesLoading && (
                <div className="courses-error">
                  <div className="error-icon">!</div>
                  <h3>Unable to Load Courses</h3>
                  <p>{coursesError}</p>
                  <button
                    className="retry-btn"
                    onClick={() => window.location.reload()}
                  >
                    Try Again
                  </button>
                </div>
              )}

              {!coursesLoading && !coursesError && courses.length === 0 && (
                <div className="no-courses">
                  <div className="no-courses-icon">📚</div>
                  <h3>No Courses Available</h3>
                  <p>This college currently doesn't have any courses listed.</p>
                </div>
              )}

              {!coursesLoading && !coursesError && categories.length > 0 && (
                <>
                  <div className="category-filters">
                    {categories.map(cat => (
                      <button
                        key={cat}
                        className={`filter-chip ${activeCategory === cat ? 'active' : ''}`}
                        onClick={() => setActiveCategory(cat)}
                      >
                        <span>{cat.charAt(0).toUpperCase() + cat.slice(1)}</span>
                        <span className="count">{groupedCourses[cat].length}</span>
                      </button>
                    ))}
                  </div>

                  <div className="courses-grid">
                    {currentCourses.map((course, index) => (
                      <div key={course.id || course.course_id || index} className="course-card">
                        <div className="course-header">
                          <span className="course-code">
                            {course.intake ? `Intake: ${course.intake}` : (course.course_code || "N/A")}
                          </span>
                          <span className="degree-badge">
                            {course.degree_type_display || course.degree_type?.toUpperCase() || "COURSE"}
                          </span>
                        </div>
                        <h3 className="course-name">{course.course_name}</h3>
                        <div className="course-meta">
                          <div className="meta-item">
                            <ClockIcon />
                            <span>{course.shift || getDurationText(course.degree_type)}</span>
                          </div>
                          <div className="meta-item">
                            <CalendarIcon />
                            <span>{course.availability || "FULL TIME"}</span>
                          </div>
                        </div>
                        <button className="apply-course-btn" onClick={() => handleApplyNow(course)}>
                          Apply Now
                          <ChevronRightIcon />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* Gallery Tab */}
        {activeTab === 'gallery' && (
          <section className="gallery-section">
            <div className="container">
              {!hasGallery ? (
                <div className="gallery-placeholder">
                  <div className="placeholder-icon">🖼️</div>
                  <p>No gallery images available for this institution.</p>
                </div>
              ) : (
                <>
                  <div className="section-header">
                    <h2>Photo Gallery</h2>
                  </div>
                  <div className="gallery-grid">
                    {galleryImages.map((img, idx) => (
                      <div
                        key={idx}
                        className="gallery-item"
                        onClick={() => openLightbox(idx)}
                      >
                        <img src={img} alt={`Gallery ${idx + 1}`} loading="lazy" />
                        <div className="gallery-item-overlay">
                          <span className="gallery-item-caption">
                            View Image {idx + 1}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        )}
      </main>

      {lightboxOpen && hasGallery && (
        <Lightbox
          images={galleryImages}
          currentIndex={currentImageIndex}
          onClose={closeLightbox}
          onPrev={prevImage}
          onNext={nextImage}
        />
      )}

      <Footer />
    </div>
  );
}

export default CollegeDetail;
