import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { getColleges } from "../services/api";
import { campusImages } from "../data/campusImages";
import "../styles/home.css";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { FaArrowRight } from "react-icons/fa";

/* ── animation helpers ── */
const stagger = (delay = 0) => ({
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: delay } },
});

function SectionReveal({ children, className, delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={stagger(delay)}
    >
      {children}
    </motion.div>
  );
}

function Home() {
  const location = useLocation();
  const [colleges, setColleges] = useState([]);
  const [stats, setStats] = useState({ totalColleges: 0, totalDistricts: 0, totalCourses: 0 });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollContainerRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [alertMessage, setAlertMessage] = useState({ show: false, message: "", type: "" });

  useEffect(() => {
    if (location.state?.success) {
      setAlertMessage({
        show: true,
        message: location.state.message || "Application submitted successfully!",
        type: "success"
      });
    } else if (location.state?.error) {
      setAlertMessage({
        show: true,
        message: location.state.message || "An error occurred. Please try again.",
        type: "error"
      });
    }
  }, [location.state]);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 500);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const fetchColleges = async () => {
      try {
        setLoading(true);
        const data = await getColleges();
        const arr = Array.isArray(data) ? data : data.results || [];
        const districts = new Set(arr.map((c) => c.location_city).filter(Boolean));
        const totalCourses = arr.reduce((sum, c) => sum + (c.courses_count || 0), 0);
        setStats({
          totalColleges: arr.length,
          totalDistricts: districts.size,
          totalCourses,
        });
        const sortedForShowcase = [...arr]
          .sort((a, b) => (b.courses_count || 0) - (a.courses_count || 0))
          .slice(0, 12);
        setColleges(
          sortedForShowcase.map((c) => ({
            ...c,
            displayImage: c.cover_image || c.college_images?.[0] || c.logo_url || null,
          }))
        );
      } catch (err) {
        setError("Failed to load colleges.");
      } finally {
        setLoading(false);
      }
    };
    fetchColleges();
  }, []);


  const checkScrollPosition = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      const maxScroll = Math.max(scrollWidth - clientWidth, 1);
      setShowLeftArrow(scrollLeft > 20);
      setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 20);
      setScrollProgress((scrollLeft / maxScroll) * 100);
    }
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const updateScrollState = () => {
      requestAnimationFrame(checkScrollPosition);
    };

    updateScrollState();
    container.addEventListener("scroll", updateScrollState);
    window.addEventListener("resize", updateScrollState);

    return () => {
      container.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [colleges, loading]);

  const scrollColleges = (dir) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollBy({ left: dir * Math.max(container.clientWidth * 0.85, 280), behavior: "smooth" });
    requestAnimationFrame(checkScrollPosition);
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    window.location.href = "/";
  };

  const serviceItems = [
    { icon: "🎓", title: "Admission Guidance", desc: "Expert guidance to navigate the complex admission process of our branch colleges and universities." },
    { icon: "🎯", title: "Career Counseling", desc: "Personalized counseling sessions to align your interests and strengths with the right career path." },
    { icon: "📚", title: "Course Selection", desc: "Helping you choose from a wide range of courses that best suit your academic background and goals." },
    { icon: "💰", title: "Scholarship Support", desc: "Information and assistance for securing various merit-based and need-based scholarships." },
    { icon: "📝", title: "Documentation", desc: "Complete support for application forms, SOPs, and all required documentation for a smooth process." },
  ];

  const processSteps = [
    { number: "01", title: "Initial Consultation", desc: "Discuss your goals, interests, and academic background with our experts." },
    { number: "02", title: "Profile Analysis", desc: "Comprehensive evaluation of your scores and profile to match with our branches." },
    { number: "03", title: "Documentation", desc: "Support in preparing and submitting application forms with precision." },
    { number: "04", title: "Admission Success", desc: "Get your admit confirmation and secure your seat in your chosen branch." },
  ];

  const homeBenefits = [
    { number: "01", title: "Personal guidance", desc: "Advice shaped around your goals." },
    { number: "02", title: "College discovery", desc: "Explore courses and institutions." },
    { number: "03", title: "Application support", desc: "Help through every admission step." },
    { number: "04", title: "Student-first care", desc: "Clear answers for you and your family." },
  ];

  const browseCategories = [
    { icon: "🏛️", title: "Find colleges", desc: "Compare institutions across Tamil Nadu.", to: "/colleges" },
    { icon: "📚", title: "Explore courses", desc: "Discover programs that fit your goals.", to: "/courses" },
    { icon: "🧭", title: "Get guidance", desc: "Talk through your next education step.", to: "/contact" },
    { icon: "📝", title: "Apply now", desc: "Start your application with our team.", to: "/application-form" },
    { icon: "🎯", title: "Plan your future", desc: "Get support choosing a career path.", to: "/contact" },
  ];

  return (
    <div className="home-container">
      <Navbar />

      <section className="home-hero-section" id="top">
        <div className="home-content-width">
          <div className="home-hero-grid">
            <motion.div
              className="home-hero-copy"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="home-eyebrow"><span aria-hidden="true">✓</span> Your next step starts here</span>
              <h1 className="home-hero-title">Start Your <span>Bright Future</span></h1>
              <p className="home-hero-description">
                Find the right college, course, and career path across Tamil Nadu with clear guidance from your first question to admission.
              </p>
              <div className="home-hero-actions">
                <Link to="/contact" className="home-primary-button">
                  Book a consultation <FaArrowRight aria-hidden="true" />
                </Link>
                <Link to="/courses" className="home-secondary-button">Explore courses</Link>
              </div>
              <div className="home-hero-stats" aria-label="LevelUp at a glance">
                {[
                  ["1,000+", "Students guided"],
                  [stats.totalColleges ? `${stats.totalColleges.toLocaleString()}+` : "1,278+", "TN colleges"],
                  [`${stats.totalDistricts || "32"}`, "Districts covered"],
                ].map(([value, label]) => (
                  <div className="home-hero-stat" key={label}>
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            <div className="home-hero-visual">
              <div className="home-hero-artwork">
                <div
                  className="home-campus-image"
                  role="img"
                  aria-label="University campus"
                  style={{ backgroundImage: `url("${campusImages.main}")` }}
                />
                <div className="home-hero-brand-lockup">
                  <img src="/levelup-logo-horizontal.png" alt="LevelUp Consultancy" />
                </div>
              </div>
              <div className="home-hero-floating-card">
                <span className="home-floating-mark" aria-hidden="true">✓</span>
                <span>
                  <small>College discovery</small>
                  <strong>{stats.totalColleges ? `${stats.totalColleges.toLocaleString()}+` : "1,278+"} institutions</strong>
                </span>
              </div>
              <div className="home-hero-callout">
                <span className="home-callout-icon" aria-hidden="true">★</span>
                <div>
                  <strong>100% free consultation</strong>
                  <span>No registration fee · Guidance at every step</span>
                </div>
              </div>
            </div>
          </div>

          <div className="home-benefit-grid" aria-label="How LevelUp supports students">
            {homeBenefits.map((benefit) => (
              <article className="home-benefit-card" key={benefit.number}>
                <span className="home-benefit-number">{benefit.number}</span>
                <div>
                  <h2>{benefit.title}</h2>
                  <p>{benefit.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="marquee-section" aria-label="LevelUp education services">
        <div className="marquee-wrapper">
          {[0, 1].map((track) => (
            <div className="marquee-track" key={track} aria-hidden={track === 1 ? "true" : undefined}>
              {["College Discovery", "Admission Guidance", "Career Counselling", "Tamil Nadu Institutions", "Course Selection"].map((item) => (
                <span className="marquee-item" key={item}>
                  {item}
                  <span className="marquee-dot" aria-hidden="true">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURED TAMIL NADU COLLEGES ── */}
      {colleges.length > 0 && (
        <section className="home-colleges-section" id="colleges">
          <div className="home-content-width home-colleges-container">
            <SectionReveal className="home-section-heading">
              <span className="home-section-kicker">Tamil Nadu institutions</span>
              <h2>Featured <span>Colleges</span></h2>
              <p>
                Explore top AICTE-listed institutions across Tamil Nadu with verified programme and intake data.
              </p>
            </SectionReveal>

            {showLeftArrow && (
              <button
                className="home-college-arrow home-college-arrow-left"
                onClick={() => scrollColleges(-1)}
                aria-label="Scroll colleges left"
              >
                <span aria-hidden="true">‹</span>
              </button>
            )}
            {showRightArrow && (
              <button
                className="home-college-arrow home-college-arrow-right"
                onClick={() => scrollColleges(1)}
                aria-label="Scroll colleges right"
              >
                <span aria-hidden="true">›</span>
              </button>
            )}

            <div className="home-colleges-scroller" ref={scrollContainerRef}>
              <div className="home-colleges-track">
                {colleges.map((college) => (
                  <Link
                    key={college.college_id}
                    to={`/colleges/${college.college_id}`}
                    className="home-college-card"
                  >
                    <div className="home-college-photo">
                      {college.displayImage ? (
                        <img
                          src={college.displayImage}
                          alt={`${college.college_name} campus`}
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="home-college-image" aria-hidden="true" />
                      )}
                      <div className="home-college-card-top">
                        <span className="home-college-type">{college.institution_type || "Institution"}</span>
                        <span className="home-college-abbreviation">{college.short_name}</span>
                      </div>
                    </div>
                    <div className="home-college-card-body">
                      <h3>{college.college_name}</h3>
                      <p className="home-college-location">
                        <span aria-hidden="true">⌖</span>
                        {college.location_city}, {college.location_state}
                      </p>
                      <div className="home-college-stats">
                        <div><strong>{college.courses_count || 0}</strong><span>Courses</span></div>
                        <div><strong>{college.total_intake || "-"}</strong><span>Intake</span></div>
                        <div><strong>{college.courses_offered_display?.length || 0}</strong><span>Streams</span></div>
                      </div>
                      <span className="home-college-card-action">View institution <FaArrowRight aria-hidden="true" /></span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="home-college-controls">
              <Link to="/colleges" className="home-view-all">View all colleges <FaArrowRight aria-hidden="true" /></Link>
              <div className="home-scroll-progress" aria-hidden="true">
                <div className="home-scroll-progress-fill" style={{ width: `${Math.max(12, scrollProgress)}%` }} />
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="home-help-section" id="how-we-help">
        <div className="home-content-width home-help-grid">
          <div className="home-help-copy">
            <span className="home-section-kicker">How we help</span>
            <h2>Your education journey, <span>made clearer.</span></h2>
            <p className="home-help-intro">From comparing colleges to preparing applications, LevelUp helps students and families move forward with confidence.</p>
            <div className="home-help-list">
              {[
                ["For students", "Find courses and colleges that fit your goals."],
                ["For families", "Get clear answers and trusted admission guidance."],
                ["Ongoing support", "Move through applications with confidence."],
              ].map(([title, detail]) => (
                <Link to="/contact" className="home-help-row" key={title}>
                  <span>
                    <strong>{title}</strong>
                    <small>{detail}</small>
                  </span>
                  <span className="home-help-action">Enquire <FaArrowRight aria-hidden="true" /></span>
                </Link>
              ))}
            </div>
            <Link to="/about" className="home-about-link">
              Get to know LevelUp <FaArrowRight aria-hidden="true" />
            </Link>
          </div>
          <div className="home-help-visual">
            <div className="home-help-campus-photo" role="img" aria-label="University campus" />
            <div className="home-help-overlay">
              <span>Education · Guidance · Growth</span>
              <strong>Helping you find your next step.</strong>
            </div>
            <div className="home-help-inset">
              <div className="home-help-academic-photo" role="img" aria-label="University lecture hall" />
            </div>
            <span className="home-help-note">One step at a time</span>
          </div>
        </div>
      </section>



      {/* ── WHAT WE DO SECTION ── */}
      <section className="home-services-section" id="services">
        <div className="home-content-width">
          <SectionReveal className="home-section-heading">
            <span className="home-section-kicker">Our expertise</span>
            <h2>What <span>We Do</span></h2>
            <p>
              Providing comprehensive support for your educational journey with personalized solutions and expert advice.
            </p>
          </SectionReveal>

          <div className="home-services-grid">
            {serviceItems.map((service, i) => (
              <motion.div
                key={i}
                className={`home-service-card home-service-card-${i + 1}`}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                whileHover={{ y: -5 }}
              >
                <span className="home-service-icon" aria-hidden="true">{service.icon}</span>
                <h3>{service.title}</h3>
                <p>{service.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ADMISSION PROCESS SECTION ── */}
      <section className="home-process-section" id="process">
        <div className="home-content-width">
          <SectionReveal className="home-section-heading">
            <span className="home-section-kicker">How it works</span>
            <h2>Admission <span>Process</span></h2>
          </SectionReveal>

          <div className="home-process-grid">
            {processSteps.map((step, i) => (
              <motion.div
                key={i}
                className="home-process-card"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.45 }}
              >
                <span className="home-process-number">STEP {step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SUCCESS STORY CTA ── */}
      <section className="success-cta-section home-contact-section" id="contact">
        {/* Animated background orbs */}
        <div className="success-bg-orb orb-1" />
        <div className="success-bg-orb orb-2" />
        <div className="success-bg-orb orb-3" />
        {/* Floating dots */}
        {[...Array(12)].map((_, i) => (
          <motion.div
            key={i}
            className="floating-dot"
            style={{
              left: `${8 + i * 8}%`,
              top: `${20 + (i % 3) * 25}%`,
              width: i % 3 === 0 ? 6 : 4,
              height: i % 3 === 0 ? 6 : 4,
            }}
            animate={{ y: [-8, 8, -8], opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 3 + i * 0.4, repeat: Infinity, delay: i * 0.25 }}
          />
        ))}

        <div className="success-cta-inner">
          {/* Header */}
          <motion.div
            className="success-cta-header"
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="success-badge">
              <span className="badge-star">★</span>
              Trusted Education Consultancy
            </div>
            <h2 className="success-cta-title">
              Start Your <span className="success-highlight">Success Story</span> Today
            </h2>
            <p className="success-cta-sub">
              Join <strong>1000+ students</strong> who have taken their next step with LevelUp.
              Expert guidance for every step of your admission journey.
            </p>
          </motion.div>

          {/* Contact Cards */}
          <div className="success-contact-grid">
            {[
              {
                icon: "📞",
                label: "Call Us",
                lines: ["+91 90033 23450 ", "+91 87786 35855"],
                sub: "Available 24/7 for your queries",
                color: "#2459dc",
                action: "tel:+919003323450",
                actionLabel: "Call Now",
              },
              {
                icon: "💬",
                label: "WhatsApp",
                lines: ["Chat with us"],
                sub: "Instant responses & file sharing",
                color: "#25D366",
                action: "https://wa.me/+919003323450",
                actionLabel: "Open WhatsApp",
              },
              {
                icon: "📍",
                label: "Visit Us",
                lines: ["Namakkal, Tamil Nadu"],
                sub: "Walk-in consultations welcome",
                color: "#d8b319",
                action: "/contact",
                actionLabel: "Get Directions",
                internal: true,
              },
            ].map((card, i) => (
              <motion.div
                key={i}
                className="success-contact-card"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ y: -10, transition: { duration: 0.25 } }}
              >
                <div className="contact-card-glow" style={{ background: card.color }} />
                <div className="contact-card-icon" style={{ background: `${card.color}18`, color: card.color }}>
                  {card.icon}
                </div>
                <div className="contact-card-label">{card.label}</div>
                <div className="contact-card-lines">
                  {card.lines.map((l, j) => (
                    <div key={j} className="contact-card-line">{l}</div>
                  ))}
                </div>
                <p className="contact-card-sub">{card.sub}</p>
                {card.internal ? (
                  <Link to={card.action} className="contact-card-btn" style={{ background: card.color }}>
                    {card.actionLabel}
                  </Link>
                ) : (
                  <a href={card.action} className="contact-card-btn" target="_blank" rel="noreferrer" style={{ background: card.color }}>
                    {card.actionLabel}
                  </a>
                )}
              </motion.div>
            ))}
          </div>

          {/* Main CTA Button */}
          <motion.div
            className="success-cta-bottom"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5, duration: 0.6 }}
          >
            <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
              <Link to="/register" className="success-main-btn">
                <span className="btn-shimmer" />
                Get Free Consultation
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </motion.div>
            <p className="success-cta-fine">No registration fee · 100% free consultation · Trusted by 1000+ students</p>
          </motion.div>

          {/* Stats strip */}
          <motion.div
            className="success-stats-strip"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.7, duration: 0.5 }}
          >
            {[
              ["1000+", "Students Helped"],
              [stats.totalColleges ? `${stats.totalColleges.toLocaleString()}+` : "1,278+", "TN Colleges"],
              [`${stats.totalDistricts || "32"}`, "Districts"],
              ["24/7", "Support"],
            ].map(([num, label], i) => (
              <div key={i} className="success-stat">
                <span className="success-stat-num">{num}</span>
                <span className="success-stat-label">{label}</span>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <Footer />

      {/* ── Scroll to Top ── */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            className="scroll-to-top show"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

export default Home;