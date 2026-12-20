import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar, { BrandCrest } from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { campusImages } from '../data/campusImages';
import { FaBullseye, FaPhoneAlt, FaWhatsapp, FaMapMarkerAlt, FaArrowRight } from 'react-icons/fa';
import { FaHandshakeSimple } from 'react-icons/fa6';
import { TbTargetArrow } from 'react-icons/tb';

const PILLARS = [
  {
    title: 'Our Vision',
    image: '/vision.png',
    alt: 'Modern university building facade',
    badgeIcon: FaBullseye,
    thumb: campusImages.campus,
    desc: 'Bridging education and industry by connecting Tamil Nadu students with accredited campuses and real career outcomes.',
    to: '/colleges',
    cta: 'Explore Colleges',
  },
  {
    title: 'Our Mission',
    image: '/mission.png',
    alt: 'Students collaborating in a science lab',
    badgeIcon: TbTargetArrow,
    thumb: campusImages.academic,
    desc: 'Delivering transparent counselling, curriculum clarity, and guided admissions support for every student and family.',
    to: '/courses',
    cta: 'Browse Courses',
  },
  {
    title: 'Our Impact',
    image: '/impact.png',
    alt: 'Smiling higher education students',
    badgeIcon: FaHandshakeSimple,
    thumb: campusImages.counselling,
    desc: 'Registered admission consultancy guiding 1,000+ families across engineering, medical, arts, and design streams cleanly.',
    to: '/contact',
    cta: 'Book Consultation',
  },
];

function About() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
        {/* Band 1: Edge-Rounded Hero Photo with Organic Wave Cutout (Ref 1 Signature) */}
        <section className="space-y-6">
          <div className="relative rounded-3xl overflow-hidden shadow-[var(--depth-lg)] h-[240px] sm:h-[340px] bg-[#081b2f]">
            <SafeImage
              src={campusImages.counselling}
              alt="LevelUp advisors counselling a Tamil Nadu student"
              loading="eager"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#081b2f]/50" />

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pb-6">
              <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight drop-shadow-sm">
                Our Story
              </h1>
              <span
                aria-hidden="true"
                className="mt-3 w-4 h-4 rounded-full bg-amber-400 border-2 border-white shadow-md"
              />
            </div>

            {/* Organic Wave Cutout along Bottom Edge */}
            <div className="absolute inset-x-0 bottom-0 leading-none pointer-events-none">
              <svg
                viewBox="0 0 1440 72"
                preserveAspectRatio="none"
                className="w-full h-10 sm:h-14 block"
                aria-hidden="true"
              >
                <path
                  d="M0,28 C340,72 680,-4 1040,42 C1220,64 1340,44 1440,22 L1440,72 L0,72 Z"
                  fill="#f6f8fb"
                />
              </svg>
            </div>
          </div>

          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="flex justify-center pb-1">
              <span className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#081b2f] shadow-md ring-1 ring-amber-400/25">
                <img
                  src="/favicon-512.png"
                  alt="LevelUp Crest"
                  className="w-7 h-7 rounded-lg"
                />
                <BrandCrest className="h-6 sm:h-7" />
              </span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#081b2f] leading-tight">
              Helping students make confident college choices
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Founded in 2024 in Tamil Nadu, <strong>LevelUp Education Consultancy</strong> guides students through verified institutions, degree specialisations, and transparent admission documentation.
            </p>
            <div
              aria-hidden="true"
              className="pt-1 flex items-center justify-center gap-2 text-xs text-slate-400"
            >
              <span className="w-2.5 h-2.5 rounded-full border border-slate-400" />
              <span>+</span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            </div>
          </div>
        </section>

        {/* Band 2: Circular Portrait Cards with Satellite Icon Badges (Ref 1 Triad, Zero Tabs) */}
        <section aria-label="Vision, Mission, and Impact" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PILLARS.map((item) => {
            const BadgeIcon = item.badgeIcon;
            return (
              <article
                key={item.title}
                className="bg-white rounded-3xl border border-slate-200/80 shadow-[var(--depth-md)] p-6 sm:p-7 flex flex-col items-center text-center justify-between gap-5"
              >
                <div className="space-y-4 flex flex-col items-center">
                  {/* Signature Circular Cutout + Overlapping Dual Satellite Circles */}
                  <div className="relative inline-block">
                    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-[#f6f8fb] shadow-md bg-slate-100">
                      <SafeImage
                        src={item.image}
                        alt={item.alt}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-full bg-amber-400 text-[#081b2f] border-2 border-white shadow-sm flex items-center justify-center text-xs absolute -right-3 top-5"
                    >
                      <BadgeIcon />
                    </span>
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm absolute -right-1 bottom-0 bg-[#0e3447]"
                    >
                      <SafeImage
                        src={item.thumb}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xl font-extrabold text-[#081b2f]">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>

                <Link
                  to={item.to}
                  className="min-h-[40px] px-5 rounded-full bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  {item.cta} <FaArrowRight className="text-[10px]" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </section>

        {/* Band 3: Key Focus Areas (L-Corner Frame Cards, Zero Tabs) */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
                Core Focus Areas
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#081b2f]">
                How We Support Students &amp; Campuses
              </h2>
            </div>
            <Link
              to="/application-form"
              className="text-xs sm:text-sm font-bold text-[#0e3447] hover:text-[#2459dc] inline-flex items-center gap-1.5"
            >
              Start an application <FaArrowRight className="text-xs" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="corner-frame-card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg sm:text-xl font-extrabold text-[#081b2f]">Student Support</h3>
                <span className="font-mono text-xs font-bold text-[#2459dc]">01</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Hands-on assistance from academic profile review through admission confirmation.
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-sm text-slate-700 font-medium">
                <li>· Admissions Guidance</li>
                <li>· Career Counseling</li>
                <li>· Entrance Exam Assistance</li>
                <li>· Application Documentation</li>
                <li>· Internships &amp; Placements</li>
              </ul>
            </div>

            <div className="corner-frame-card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg sm:text-xl font-extrabold text-[#081b2f]">
                  Institutional Support
                </h3>
                <span className="font-mono text-xs font-bold text-[#2459dc]">02</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Strengthening academic delivery, research visibility, and student readiness.
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-sm text-slate-700 font-medium">
                <li>· Curriculum Development</li>
                <li>· Industry Collaborations</li>
                <li>· Research Support</li>
                <li>· Infrastructure Enhancement</li>
                <li>· Process Improvement</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Band 4: Connect With Us (Dark Sculpted Band, Zero Tabs) */}
        <section className="dark-sculpt-band rounded-3xl p-6 sm:p-8 text-white grid grid-cols-1 md:grid-cols-3 gap-5 items-center shadow-[var(--depth-lg)]">
          <div className="space-y-2">
            <BrandCrest className="h-8 sm:h-9" />
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Connect With Us
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">Speak with LevelUp</h2>
            <p className="text-xs sm:text-sm text-slate-200">
              Join 1,000+ Tamil Nadu students who found their right seat with our team.
            </p>
          </div>

          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex items-center gap-2.5">
              <FaPhoneAlt className="text-amber-300 text-xs" aria-hidden="true" />
              <span>
                <a href="tel:+919003324560" className="hover:text-amber-300 transition-colors">
                  +91 90033 24560
                </a>
                <span className="mx-2 text-white/40">&middot;</span>
                <a href="tel:+918778635855" className="hover:text-amber-300 transition-colors">
                  +91 87786 35855
                </a>
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <FaMapMarkerAlt className="text-amber-300 text-xs" aria-hidden="true" />
              <span>Puduchatram, Namakkal, Tamil Nadu</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 md:justify-end">
            <a
              href="https://wa.me/919003324560"
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] px-5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <FaWhatsapp aria-hidden="true" /> WhatsApp
            </a>
            <Link
              to="/contact"
              className="min-h-[44px] px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-xs sm:text-sm font-bold inline-flex items-center transition-colors"
            >
              Book Consultation
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default About;