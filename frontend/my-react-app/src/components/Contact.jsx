import { useEffect, useState } from 'react';
import { FiArrowUpRight, FiMail, FiMapPin, FiPhone } from 'react-icons/fi';
import Navbar from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { campusImages } from '../data/campusImages';
import { submitContactMessage, sendContactConfirmationEmail } from '../services/api';

const FAQS = [
  {
    q: 'How soon will I hear back?',
    a: 'We aim to respond to all enquiries within 24 hours on business days.',
  },
  {
    q: 'Is the initial consultation free?',
    a: 'Yes! Your first 30-minute session with a LevelUp Consultancy advisor is completely free.',
  },
  {
    q: 'Can I visit the office directly?',
    a: 'Absolutely. Walk-ins are welcome during office hours at our Puduchatram, Namakkal location.',
  },
  {
    q: 'Do you offer online counselling?',
    a: 'Yes, we offer full online counselling via video call for students across Tamil Nadu.',
  },
];

function Contact() {
  const [formState, setFormState] = useState('idle');
  const [submitError, setSubmitError] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [emailStatus, setEmailStatus] = useState('idle');
  const [activeFaq, setActiveFaq] = useState(0);
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const validatePhone = (phone) => {
    if (!phone) return 'Phone number is required';
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return 'Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9';
    }
    return '';
  };

  const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address';
    return '';
  };

  const validateName = (name) => {
    if (!name) return 'Full name is required';
    if (name.trim().length < 2) return 'Name must be at least 2 characters';
    if (!/^[a-zA-Z\s]*$/.test(name)) return 'Name should only contain letters';
    return '';
  };

  const handlePhoneChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
    setFormData((prev) => ({ ...prev, phone: val }));
    setPhoneError(validatePhone(val));
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, email: val }));
    setEmailError(validateEmail(val));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitAttempted(true);

    const nameErr = validateName(formData.name);
    const phoneErr = validatePhone(formData.phone);
    const emailErr = validateEmail(formData.email);
    const subjectErr = formData.subject ? '' : 'Please select a subject';
    const messageErr =
      !formData.message || formData.message.trim().length < 10
        ? 'Message must be at least 10 characters'
        : '';

    setPhoneError(phoneErr);
    setEmailError(emailErr);

    if (nameErr || phoneErr || emailErr || subjectErr || messageErr) {
      return;
    }

    setFormState('loading');
    setSubmitError('');
    try {
      const result = await submitContactMessage(formData);
      if (!result.success) {
        setSubmitError(result.error || 'Could not send your message. Please try again.');
        setFormState('error');
        return;
      }

      const refId = result.reference_id || '';
      const emailUsed = formData.email.trim();
      setReferenceId(refId);
      setSubmittedEmail(emailUsed);
      setFormState('success');
      setSubmitAttempted(false);
      setFormData({ name: '', phone: '', email: '', subject: '', message: '' });
      setPhoneError('');
      setEmailError('');

      if (result.storage === 'supabase') {
        setEmailStatus('sending');
        const emailResult = await sendContactConfirmationEmail(refId);
        setEmailStatus(emailResult.sent ? 'sent' : 'pending');
      } else {
        setEmailStatus('local');
      }
    } catch {
      setSubmitError('Something went wrong. Please try again.');
      setFormState('error');
    }
  };

  const nameError =
    formData.name || submitAttempted ? validateName(formData.name) : '';
  const subjectError =
    submitAttempted && !formData.subject ? 'Please select a subject' : '';
  const messageError =
    (formData.message.length > 0 || submitAttempted) && formData.message.trim().length < 10
      ? 'Message must be at least 10 characters'
      : '';

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* Dark Sculpted Header */}
        <section className="dark-sculpt-band rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--depth-lg)]">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
              Contact LevelUp · Free 30-Min Consultation
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              Get in touch. <span className="text-amber-300">Plan your next step.</span>
            </h1>
          </div>
          <a
            href="tel:+919003324560"
            className="min-h-[46px] px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-xs sm:text-sm font-bold inline-flex items-center gap-2 self-start sm:self-auto shadow-md tabular-nums transition-colors"
          >
            <FiPhone aria-hidden="true" /> +91 90033 24560
          </a>
        </section>

        {/* Main Split Grid: Office & Map (Left L-Corner Frame) + Send a Message (Right Visual Card) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 corner-frame-card p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#2459dc]">
                Office &amp; Direct Support
              </p>
              <h2 className="text-xl font-extrabold text-[#081b2f] mt-0.5">
                Visit or Call Our Team
              </h2>
            </div>

            <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
              {[
                {
                  href: 'tel:+919003324560',
                  icon: FiPhone,
                  title: 'Call our team',
                  val: '+91 90033 24560',
                },
                {
                  href: 'tel:+918778635855',
                  icon: FiPhone,
                  title: 'Alternate number',
                  val: '+91 87786 35855',
                },
                {
                  href: 'mailto:info@levelup.in',
                  icon: FiMail,
                  title: 'Email us',
                  val: 'info@levelup.in',
                },
                {
                  href: 'https://www.google.com/maps/place/Puduchatram,+Tamil+Nadu',
                  icon: FiMapPin,
                  title: 'Visit office',
                  val: 'Puduchatram, Namakkal, TN - 637018',
                  external: true,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.title}
                    href={item.href}
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noopener noreferrer' : undefined}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#0e3447] text-amber-300 flex items-center justify-center shrink-0">
                        <Icon aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {item.title}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-[#081b2f] truncate tabular-nums">
                          {item.val}
                        </div>
                      </div>
                    </div>
                    <FiArrowUpRight className="text-slate-400 shrink-0" aria-hidden="true" />
                  </a>
                );
              })}
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 h-44 bg-slate-100">
              <iframe
                title="Map showing Puduchatram, Tamil Nadu"
                src="https://maps.google.com/maps?q=Puduchatram%2C%20Tamil%20Nadu&z=13&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full border-0"
              />
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-[var(--depth-md)] overflow-hidden">
            <div className="relative h-32 sm:h-36">
              <SafeImage
                src={campusImages.counselling}
                alt="LevelUp student advisory session"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#081b2f]/90 via-[#081b2f]/65 to-transparent" />
              <div className="absolute inset-y-0 left-5 sm:left-6 flex flex-col justify-center text-white">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Direct Enquiry
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">Send a Message</h2>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {formState === 'success' ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-xl font-bold">
                    ✓
                  </div>
                  <h3 className="text-xl font-bold text-[#081b2f]">
                    Message Sent Successfully!
                  </h3>
                  {referenceId && (
                    <p className="font-mono text-xs font-bold text-[#2459dc]">
                      Reference: {referenceId}
                    </p>
                  )}
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Thank you for reaching out. A counselor will contact you shortly.
                  </p>
                  <p className="text-xs text-slate-500">
                    {emailStatus === 'sending' &&
                      `Sending confirmation email to ${submittedEmail}...`}
                    {emailStatus === 'sent' &&
                      `Confirmation email sent to ${submittedEmail}.`}
                    {emailStatus === 'pending' &&
                      `Your enquiry is saved; email confirmation to ${submittedEmail} is pending.`}
                    {emailStatus === 'local' &&
                      'Saved in local preview mode. Email confirmation activates once Supabase is connected.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFormState('idle');
                      setReferenceId('');
                      setEmailStatus('idle');
                    }}
                    className="min-h-[44px] px-5 rounded-full bg-[#0e3447] text-white text-sm font-semibold"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="contact-name" className="block text-xs font-bold text-[#081b2f]">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        placeholder="Enter your name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm"
                        required
                      />
                      {nameError && <p className="text-[11px] font-medium text-rose-600">{nameError}</p>}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="contact-phone" className="block text-xs font-bold text-[#081b2f]">
                        Phone Number <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        placeholder="9876543210"
                        maxLength={10}
                        value={formData.phone}
                        onChange={handlePhoneChange}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm tabular-nums"
                        required
                      />
                      {phoneError && <p className="text-[11px] font-medium text-rose-600">{phoneError}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="contact-email" className="block text-xs font-bold text-[#081b2f]">
                        Email Address <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        placeholder="name@example.com"
                        value={formData.email}
                        onChange={handleEmailChange}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm"
                        required
                      />
                      {emailError && <p className="text-[11px] font-medium text-rose-600">{emailError}</p>}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="contact-subject" className="block text-xs font-bold text-[#081b2f]">
                        Subject <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="contact-subject"
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm"
                        required
                      >
                        <option value="">Select a topic</option>
                        <option>Admissions Strategy</option>
                        <option>Scholarship Support</option>
                        <option>Course Guidance</option>
                        <option>Career Counselling</option>
                        <option>College Selection</option>
                        <option>Other Enquiry</option>
                      </select>
                      {subjectError && (
                        <p className="text-[11px] font-medium text-rose-600">{subjectError}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="contact-message" className="block text-xs font-bold text-[#081b2f]">
                      Message <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      rows="4"
                      placeholder="How can we help you today?"
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm"
                      required
                    />
                    {messageError && (
                      <p className="text-[11px] font-medium text-rose-600">{messageError}</p>
                    )}
                  </div>

                  {formState === 'error' && (
                    <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700" role="alert">
                      {submitError || 'Something went wrong. Please try again.'}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={formState === 'loading'}
                    className="w-full sm:w-auto min-h-[46px] px-7 rounded-full bg-[#0e3447] hover:bg-[#2459dc] disabled:opacity-50 text-white text-sm font-bold shadow-sm transition-colors"
                  >
                    {formState === 'loading' ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Quick Answers FAQ Grid (No Tabs) */}
        <section className="space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2459dc]">
              Quick Answers
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#081b2f]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQS.map((faq, idx) => {
              const open = activeFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="corner-frame-card overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setActiveFaq(open ? null : idx)}
                    className="w-full min-h-[52px] px-5 py-3 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-[#081b2f]"
                  >
                    <span>{faq.q}</span>
                    <span className="w-7 h-7 rounded-full bg-[#0e3447] text-amber-300 font-mono text-sm flex items-center justify-center shrink-0">
                      {open ? '−' : '+'}
                    </span>
                  </button>
                  {open && (
                    <p className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-2.5">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Contact;