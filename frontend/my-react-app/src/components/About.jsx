import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { campusImages } from "../data/campusImages";
import "../styles/about.css";
import { FaBullseye } from "react-icons/fa";
import { FaHandshakeSimple } from "react-icons/fa6";
import { TbTargetArrow } from "react-icons/tb";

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

function About() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="about-page-premium">
      <Navbar />

      {/* Hero Section */}
      <section className="about-hero-premium about-story-hero">
        <div className="container">
          <SectionReveal className="about-hero-content">
            <div className="section-label-premium">
              <span className="label-dot" />
              The LevelUp Story
            </div>
            <h1>Our <span className="title-highlight">Story</span></h1>
            <p>Helping students turn important education choices into confident next steps across Tamil Nadu.</p>
          </SectionReveal>
        </div>
      </section>

      {/* Who We Are Section */}
      <section className="about-story-section">
        <div className="container">
          <div className="story-grid">
            <SectionReveal className="story-content" delay={0.1}>
              <h2>Who <span className="title-highlight">We Are</span></h2>
              <p>
                <strong>LevelUp Education Consultancy</strong> supports students exploring higher education options across Tamil Nadu. We offer practical guidance on choosing colleges and courses, preparing documents, and navigating the admission process.
              </p>
              <p>
                We guide students aspiring for engineering and medical courses by providing tailored admission assistance, including counseling on college selection, documentation, and logistical support. Leveraging our local expertise and networks, we help students navigate competitive exams and gain entry to reputable institutions.
              </p>
              <p>
                In medical admissions, we facilitate placements in both renowned Indian medical colleges and private institutions across Tamil Nadu. Operating in Tamil Nadu, we align our services with regional academic requirements to help students achieve their professional education goals.
              </p>
            </SectionReveal>
            <SectionReveal className="story-visual" delay={0.3}>
              <div className="story-image-wrapper story-image-collage card-3d">
                <div
                  className="story-campus-image"
                  role="img"
                  aria-label="University campus building"
                  style={{ backgroundImage: `url("${campusImages.campus}")` }}
                />
                <div className="story-lab-image">
                  <div
                    className="story-lab-photo"
                    role="img"
                    aria-label="Academic lecture hall"
                    style={{ backgroundImage: `url("${campusImages.academic}")` }}
                  />
                </div>
                <div className="story-badge">
                  <span>Education guidance</span>
                  <strong>Since 2024</strong>
                </div>
              </div>
            </SectionReveal>
          </div>
        </div>
      </section>

      {/* Vision & Mission Section */}
      <section className="about-values-section premium-3d-wrap">
        <div className="container">
          <SectionReveal className="about-values-heading">
            <div className="section-label-premium"><span className="label-dot" /> What guides us</div>
            <h2>Our purpose, <span className="title-highlight">in every step.</span></h2>
            <p>Our values shape how we guide students, support families, and work with institutions.</p>
          </SectionReveal>
          <div className="values-grid">
            <SectionReveal className="value-card-modern card-3d" delay={0.1}>
              <div className="value-header">
                 <div className="value-icon-wrap"> <FaBullseye /></div> 
                  <h3>Our Vision</h3>
              </div>
              
              
              <p>To empower students and institutions by bridging the gap between education and industry, creating a future-ready generation of professionals and innovators.</p>
            </SectionReveal>
            <SectionReveal className="value-card-modern card-3d" delay={0.2}>
              <div className="value-header">
                <div className="value-icon-wrap"><TbTargetArrow /></div>
                <h3>Our Mission</h3>
              </div>
              <ul className="mission-list">
                <li>Guide students in choosing the right academic paths and career opportunities</li>
                <li>Support institutions in curriculum development and research</li>
                <li>Facilitate holistic development through career counseling</li>
                <li>Promote global standards in education</li>
              </ul>
            </SectionReveal>
            <SectionReveal className="value-card-modern card-3d" delay={0.3}>
              <div className="value-header">
                <div className="value-icon-wrap"><FaHandshakeSimple /></div>
                <h3>Our Impact</h3>
              </div>
              <p>As a registered admission consultancy, we play a vital role in bridging students with suitable engineering and medical colleges, fostering educational growth and professional development.</p>
            </SectionReveal>
          </div>
        </div>
      </section>

      {/* Key Focus Areas */}
      <section className="focus-areas-section">
        <div className="container">
          <SectionReveal className="section-header-centered">
            <div className="section-label-premium"><span className="label-dot" /> Core Domains</div>
            <h2 className="section-title-premium">Key Focus <span className="title-highlight">Areas</span></h2>
          </SectionReveal>

          <div className="focus-grid">
            <SectionReveal className="focus-card" delay={0.1}>
              <div className="focus-header">
                <span className="focus-icon">🎓</span>
                <h3>Student Support</h3>
              </div>
              <ul className="focus-list">
                <li>Admissions Guidance</li>
                <li>Career Counseling</li>
                <li>Entrance Exam Assistance</li>
                <li>Application Support</li>
                <li>Internships & Placements</li>
              </ul>
            </SectionReveal>

            <SectionReveal className="focus-card" delay={0.2}>
              <div className="focus-header">
                <span className="focus-icon">🏛️</span>
                <h3>Institutional Support</h3>
              </div>
              <ul className="focus-list">
                <li>Curriculum Development</li>
                <li>Industry Collaborations</li>
                <li>Research Support</li>
                <li>Infrastructure Enhancement</li>
                <li>Process Improvement</li>
              </ul>
            </SectionReveal>

          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="success-cta-section">
        <div className="container">
          <SectionReveal className="cta-premium-inner">
            <h2>Start Your Success Story Today</h2>
            <p>Join 1000+ students who have taken their next step with LevelUp.</p>
            
            <div className="cta-contact-grid">
              <div className="cta-contact-item">
                <span className="cta-icon">📞</span>
                <div className="cta-text gap-10">
                  <strong>Call Us</strong>
                  <span>+91 89252 62724 | </span>
                  <span>+91 93607 05445</span>
                </div>
              </div>
              <div className="cta-contact-item">
                <span className="cta-icon">💬</span>
                <div className="cta-text">
                  <strong>WhatsApp</strong>
                  <span>Chat with us for instant response</span>
                </div>
              </div>
              <div className="cta-contact-item">
                <span className="cta-icon">📍</span>
                <div className="cta-text">
                  <strong>Visit Us</strong>
                  <span>Thiruvarur, Tamil Nadu</span>
                </div>
              </div>
            </div>

            <Link to="/contact" className="btn-cta-premium">Get Free Consultation</Link>
          </SectionReveal>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default About;