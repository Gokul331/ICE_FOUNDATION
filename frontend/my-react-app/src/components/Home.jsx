import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { getColleges } from "../services/api";
import "../styles/home.css";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { FaArrowRight } from "react-icons/fa";

/* ── animation helpers ── */
const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};
const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.5 } },
};
const stagger = (delay = 0) => ({
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: delay } },
});
const cardHover = { y: -8, boxShadow: "0 20px 40px rgba(37,86,105,0.12)" };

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
    scrollContainerRef.current?.scrollBy({ left: dir * 380, behavior: "smooth" });
    requestAnimationFrame(checkScrollPosition);
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    window.location.href = "/";
  };

  const placeholder = (name) =>
    `https://via.placeholder.com/400x300/f8fafc/255669?text=${encodeURIComponent(name || "College")}`;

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

  return (
    <div className="home-container">
      <Navbar />

      {/* ── HERO ── */}
      <section className="hero-split hero-photo">
        <motion.div
          className="hero-split-left"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="hero-badge">
            <span className="badge-pulse" />
            Your next step starts here
          </div>
          <h1 className="hero-title">
            <span>Start Your</span>
            <span className="title-highlight">Bright Future</span>
          </h1>
          <p className="hero-desc">
            Find the right college, course, and career path with clear guidance from your first question to admission.
          </p>
          <div className="hero-buttons">
            <Link to="/contact" className="btn-dark">
              Book a consultation <FaArrowRight aria-hidden="true" />
            </Link>
            <Link to="/courses" className="btn-outline">
              Explore courses
            </Link>
          </div>
          <div className="hero-trust">
            <span className="hero-trust-mark">1000+</span>
            <span>students guided toward a brighter future</span>
          </div>
        </motion.div>
      </section>

      <section className="home-benefit-section" aria-label="How LevelUp supports students">
        <div className="home-benefit-grid">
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
      </section>

      <section className="help-section" id="services">
        <div className="help-copy">
          <span className="help-kicker">How we help</span>
          <h2>Your education journey, <span>made clearer.</span></h2>
          <p>From comparing colleges to preparing applications, LevelUp helps students and families move forward with confidence.</p>
          <div className="help-list">
            {[
              ["For students", "Find courses and colleges that fit your goals."],
              ["For families", "Get clear answers and trusted admission guidance."],
              ["Ongoing support", "Move through applications with confidence."],
            ].map(([title, detail]) => (
              <Link to="/contact" className="help-row" key={title}>
                <span className="help-row-copy">
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </span>
                <span className="help-row-action">Enquire <FaArrowRight aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
          <Link to="/about" className="help-about-link">
            Get to know LevelUp <FaArrowRight aria-hidden="true" />
          </Link>
        </div>
        <div className="help-visual" aria-label="LevelUp education guidance">
          <div className="help-visual-frame" />
          <div className="help-visual-card">
            <img className="help-visual-campus" src="/5.jpeg" alt="University campus in Tamil Nadu" loading="lazy" />
            <div className="help-visual-overlay">
              <span>EDUCATION · GUIDANCE · GROWTH</span>
              <strong>Helping you find your next step.</strong>
            </div>
            <div className="help-visual-secondary">
              <img src="/2.jpg" alt="Researchers working together in a laboratory" loading="lazy" />
            </div>
          </div>
          <div className="help-note">
            <span className="help-note-dot" />
            One step at a time, all the way forward.
          </div>
        </div>
      </section>

      {/* ── MARQUEE ── */}
      <section className="marquee-section">
        <div className="marquee-wrapper">
          {[0, 1].map((copy) => (
            <div key={copy} className="marquee-track" aria-hidden={copy === 1}>
              {["Engineering & Technology", "Computer Applications", "Management", "AI & Data Science", "Hotel Management & Catering", "Design", "Applied Arts & Crafts", "Logistics", "Planning", "Travel & Tourism"].map((item, i) => (
                <span key={i} className="marquee-item">
                  <span className="marquee-dot">◆</span>
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURED TAMIL NADU COLLEGES ── */}
      {colleges.length > 0 && (
        <section className="colleges-horizontal-section">
          <div className="colleges-horizontal-container">
            <SectionReveal className="section-header-centered">
              <motion.div className="section-label-premium" variants={fadeUp}>
                <span className="label-dot" />
                Tamil Nadu Institutions
              </motion.div>
              <motion.h2 className="section-title-premium" variants={fadeUp}>
                Featured <span className="title-highlight">Colleges</span>
              </motion.h2>
              <motion.p className="section-subtitle-premium" variants={fadeUp}>
                Explore top AICTE-listed institutions across Tamil Nadu with verified programme and intake data.
              </motion.p>
            </SectionReveal>

            {showLeftArrow && (
              <button
                className="horizontal-scroll-arrow left"
                onClick={() => scrollColleges(-1)}
                aria-label="Scroll colleges left"
              >
                ‹
              </button>
            )}
            {showRightArrow && (
              <button
                className="horizontal-scroll-arrow right"
                onClick={() => scrollColleges(1)}
                aria-label="Scroll colleges right"
              >
                ›
              </button>
            )}

            <div className="horizontal-scroll-wrapper" ref={scrollContainerRef}>
              <div className="horizontal-scroll-track">
                {colleges.map((college) => (
                  <Link
                    key={college.college_id}
                    to={`/colleges/${college.college_id}`}
                    className="horizontal-college-card"
                    style={{ minWidth: "340px", maxWidth: "340px", flexShrink: 0 }}
                  >
                    <div className="horizontal-card-inner">
                      <div className="horizontal-card-image">
                        <span className="horizontal-badge">{college.institution_type || "Institution"}</span>
                        <div
                          style={{
                            width: "100%",
                            textAlign: "center",
                            fontSize: "2.4rem",
                            fontWeight: 900,
                            color: "#2459dc",
                            letterSpacing: "0.06em",
                          }}
                        >
                          {college.short_name}
                        </div>
                      </div>
                      <div className="horizontal-card-content">
                        <h3 className="horizontal-college-title" style={{ fontSize: "1.08rem", minHeight: "3em" }}>
                          {college.college_name}
                        </h3>
                        <div className="horizontal-college-location">
                          <span>📍</span>
                          <span>{college.location_city}, {college.location_state}</span>
                        </div>
                        <div className="horizontal-college-stats">
                          <div className="stat-item">
                            <span>{college.courses_count || 0}</span>
                            <span>Courses</span>
                          </div>
                          <div className="stat-item">
                            <span>{college.total_intake || "-"}</span>
                            <span>Intake</span>
                          </div>
                          <div className="stat-item">
                            <span>{college.courses_offered_display?.length || 0}</span>
                            <span>Streams</span>
                          </div>
                        </div>
                        <div className="horizontal-card-separator" />
                        <div className="horizontal-card-action">
                          <span>View Institution</span>
                          <span className="arrow-icon">→</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="scroll-progress-indicator">
              <div className="scroll-progress-bar">
                <div className="scroll-progress-fill" style={{ width: `${Math.max(12, scrollProgress)}%` }} />
              </div>
            </div>
          </div>
        </section>
      )}



      {/* ── WHAT WE DO SECTION ── */}
      <section className="services-section premium-3d-wrap">
        <div className="services-container">
          <SectionReveal className="section-header-centered">
            <motion.div className="section-label-premium" variants={fadeUp}>
              <span className="label-dot" />
              Our Expertise
            </motion.div>
            <motion.h2 className="section-title-premium" variants={fadeUp}>
              What <span className="title-highlight">We Do</span>
            </motion.h2>
            <motion.p className="section-subtitle-premium" variants={fadeUp}>
              Providing comprehensive support for your educational journey with personalized solutions and expert advice.
            </motion.p>
          </SectionReveal>

          <div className="services-grid">
            {serviceItems.map((service, i) => (
              <motion.div
                key={i}
                className="service-card card-3d"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                whileHover={{ y: -10 }}
              >
                <div className="service-icon-wrapper">
                  <div className="service-icon-bg" />
                  <span className="service-icon">{service.icon}</span>
                  <h3 className="service-card-title">{service.title}</h3>
                </div>

                <p className="service-card-desc">{service.desc}</p>
                <div className="service-card-line" />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ADMISSION PROCESS SECTION ── */}
      <section className="process-section premium-3d-wrap">
        <div className="process-container">
          <SectionReveal className="section-header-centered">
            <motion.div className="section-label-premium" variants={fadeUp}>
              <span className="label-dot" />
              How It Works
            </motion.div>
            <motion.h2 className="section-title-premium" variants={fadeUp}>
              Admission <span className="title-highlight">Process</span>
            </motion.h2>
          </SectionReveal>

          <div className="process-steps">
            <div className="process-line-connector" />
            {processSteps.map((step, i) => (
              <motion.div
                key={i}
                className="process-step-item card-3d"
                initial={{ opacity: 0, x: i % 2 === 0 ? -40 : 40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2, duration: 0.6 }}
              >
                <div className="step-number-box">
                  <span className="step-number">{step.number}</span>
                </div>
                <div className="step-content">
                  <h3 className="step-title">{step.title}</h3>
                  <p className="step-desc">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SUCCESS STORY CTA ── */}
      <section className="success-cta-section">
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
                lines: ["+91 89252 62724 ", "+91 93607 05445"],
                sub: "Available 24/7 for your queries",
                color: "#2459dc",
                action: "tel:+918925262724",
                actionLabel: "Call Now",
              },
              {
                icon: "💬",
                label: "WhatsApp",
                lines: ["Chat with us"],
                sub: "Instant responses & file sharing",
                color: "#25D366",
                action: "https://wa.me/+918925262724",
                actionLabel: "Open WhatsApp",
              },
              {
                icon: "📍",
                label: "Visit Us",
                lines: ["Thiruvarur, Tamil Nadu"],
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
              [`${stats.totalColleges || "1,278"}+`, "TN Colleges"],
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