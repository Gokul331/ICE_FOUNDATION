import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getApplicationAccessEmail, getApplicationDetail } from '../services/api';
import Navbar, { BrandCrest } from './Navbar';
import Footer from './Footer';
import SafeImage from './SafeImage';
import { campusImages } from '../data/campusImages';
import { FaArrowLeft, FaPrint, FaPhoneAlt, FaCheckCircle } from 'react-icons/fa';

const statusMeta = (status) => {
  switch (String(status ?? '').toLowerCase()) {
    case 'admitted':
      return { label: 'Admitted', tone: 'text-emerald-700' };
    case 'contacted':
      return { label: 'In review', tone: 'text-amber-700' };
    case 'rejected':
      return { label: 'Closed', tone: 'text-rose-700' };
    default:
      return { label: 'Submitted', tone: 'text-[#2459dc]' };
  }
};

function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [activeTab, setActiveTab] = useState('institution');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const fetchDetail = async () => {
      setLoading(true);
      setError('');
      try {
        const verifiedEmail = await getApplicationAccessEmail();
        if (!verifiedEmail) {
          navigate('/my-applications', { replace: true });
          return;
        }
        const data = await getApplicationDetail(id);
        if (active) setApplication(data);
      } catch (err) {
        if (active) setError(err.message || 'Could not retrieve this application.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchDetail();
    window.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f6f8fb]">
        <Navbar />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
          <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!application) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f6f8fb]">
        <Navbar />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
          <h1 className="text-2xl font-extrabold text-[#081b2f]">Application Not Found</h1>
          <p className="text-sm text-slate-600">
            {error || 'No application with that reference was found for this verified email address.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/my-applications')}
            className="min-h-[44px] px-6 rounded-full bg-[#0e3447] text-white text-sm font-semibold"
          >
            Return to Dashboard
          </button>
        </main>
        <Footer />
      </div>
    );
  }

  const statusInfo = statusMeta(application.status);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => navigate('/my-applications')}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#081b2f] hover:text-[#2459dc] self-start min-h-[40px]"
          >
            <FaArrowLeft className="text-xs" aria-hidden="true" /> Back to Dashboard
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-5 rounded-full bg-white border border-slate-200 hover:border-[#0e3447] text-xs font-bold text-[#081b2f] inline-flex items-center gap-2 self-start sm:self-auto shadow-sm"
          >
            <FaPrint aria-hidden="true" /> Print Hardcopy
          </button>
        </div>

        {/* Sculpted Portal Header Card */}
        <section className="dark-sculpt-band rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[var(--depth-lg)]">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/favicon-192.png"
                alt="LevelUp Crest"
                decoding="async"
                className="w-7 h-7 rounded-lg ring-1 ring-amber-400/30 shrink-0"
              />
              <BrandCrest className="h-6 sm:h-7" />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Application Record · Ref #{application.application_id}
            </p>
            <h1 className="text-xl sm:text-3xl font-extrabold text-white">
              {application.college_name || 'Institution Application'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 tabular-nums">
              {application.course_name || 'Course not specified'} · Submitted{' '}
              {new Date(application.created_at).toLocaleDateString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-2xl px-5 py-3 text-center shrink-0 shadow-md">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Status
            </div>
            <div className={`text-sm font-extrabold inline-flex items-center gap-1.5 ${statusInfo.tone}`}>
              <FaCheckCircle className="text-xs" aria-hidden="true" /> {statusInfo.label}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div
              role="tablist"
              aria-label="Application sections"
              className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-slate-200 shadow-sm no-print"
            >
              {[
                { id: 'institution', label: 'Institution & Choice' },
                { id: 'personal', label: 'Applicant & Parents' },
                { id: 'academics', label: 'Academics & Address' },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[40px] px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#0e3447] text-white'
                        : 'text-slate-600 hover:text-[#081b2f]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'institution' && (
              <div className="corner-frame-card p-6 space-y-4">
                <h2 className="text-base font-extrabold text-[#081b2f] border-b border-slate-100 pb-2.5">
                  Institution &amp; Course Selection
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="sm:col-span-2">
                    <div className="text-xs text-slate-500">College Name</div>
                    <div className="font-bold text-[#081b2f] mt-0.5">
                      {application.college_name || 'Not specified'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Course Selected</div>
                    <div className="font-semibold text-[#081b2f] mt-0.5">
                      {application.course_name || 'Not specified'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Department</div>
                    <div className="font-semibold text-[#081b2f] mt-0.5">
                      {application.department_name || 'Not specified'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Reference Name</div>
                    <div className="font-semibold text-[#081b2f] mt-0.5">
                      {application.reference_name || 'None'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'personal' && (
              <div className="space-y-4">
                <div className="corner-frame-card p-6 space-y-3.5">
                  <h2 className="text-base font-extrabold text-[#081b2f] border-b border-slate-100 pb-2">
                    Applicant Identity
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">Full Name</div>
                      <div className="font-semibold text-[#081b2f]">
                        {application.first_name} {application.last_name}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Mobile Number</div>
                      <div className="font-semibold text-[#081b2f] tabular-nums">
                        {application.mobile_number}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Email Address</div>
                      <div className="font-semibold text-[#081b2f]">{application.email_id}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Date of Birth</div>
                      <div className="font-semibold text-[#081b2f] tabular-nums">
                        {application.date_of_birth
                          ? new Date(application.date_of_birth).toLocaleDateString('en-IN')
                          : 'Not specified'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Gender · Community</div>
                      <div className="font-semibold text-[#081b2f] capitalize">
                        {application.gender || 'N/A'} · {application.community || 'N/A'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Blood Group</div>
                      <div className="font-semibold text-[#081b2f]">
                        {application.blood_group || 'Not specified'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="corner-frame-card p-6 space-y-3.5">
                  <h2 className="text-base font-extrabold text-[#081b2f] border-b border-slate-100 pb-2">
                    Parent Details
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">Father&apos;s Name</div>
                      <div className="font-semibold text-[#081b2f]">
                        {application.father_name || 'Not specified'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Father&apos;s Mobile</div>
                      <div className="font-semibold text-[#081b2f] tabular-nums">
                        {application.father_mobile || 'Not specified'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Mother&apos;s Name</div>
                      <div className="font-semibold text-[#081b2f]">
                        {application.mother_name || 'Not specified'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Mother&apos;s Mobile</div>
                      <div className="font-semibold text-[#081b2f] tabular-nums">
                        {application.mother_mobile || 'Not specified'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'academics' && (
              <div className="space-y-4">
                <div className="corner-frame-card p-6 space-y-3.5">
                  <h2 className="text-base font-extrabold text-[#081b2f] border-b border-slate-100 pb-2">
                    Academic Percentages
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm tabular-nums">
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                      <div className="text-xs text-slate-500">10th Marks</div>
                      <div className="font-extrabold text-lg text-[#081b2f]">
                        {application.tenth_marks_percentage ?? '—'}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                      <div className="text-xs text-slate-500">12th Marks</div>
                      <div className="font-extrabold text-lg text-[#081b2f]">
                        {application.twelfth_marks_percentage ?? '—'}%
                      </div>
                    </div>
                    {application.has_diploma && (
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                        <div className="text-xs text-slate-500">Diploma</div>
                        <div className="font-extrabold text-lg text-[#081b2f]">
                          {application.diploma_marks_percentage ?? '—'}%
                        </div>
                      </div>
                    )}
                    {application.has_ug && (
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                        <div className="text-xs text-slate-500">Graduation</div>
                        <div className="font-extrabold text-lg text-[#081b2f]">
                          {application.ug_marks_percentage ?? '—'}%
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="corner-frame-card p-6 space-y-2.5 text-sm">
                  <h2 className="text-base font-extrabold text-[#081b2f] border-b border-slate-100 pb-2">
                    Mailing Address
                  </h2>
                  <p className="font-medium text-[#081b2f]">
                    {application.address_line1 || 'Not specified'}
                  </p>
                  {application.address_line2 && (
                    <p className="text-slate-600">{application.address_line2}</p>
                  )}
                  <p className="text-slate-600 tabular-nums">
                    {application.city || 'Not specified'}
                    {application.pincode ? ` - ${application.pincode}` : ''}
                  </p>
                </div>
              </div>
            )}

            {/* Complete Print-Only Summary */}
            <div className="hidden print:block space-y-3 text-sm pt-4 border-t border-slate-300">
              <p>
                <strong>Applicant:</strong> {application.first_name} {application.last_name} ·{' '}
                {application.mobile_number} · {application.email_id}
              </p>
              <p>
                <strong>Parents:</strong> Father: {application.father_name} ({application.father_mobile}) · Mother: {application.mother_name}
              </p>
              <p>
                <strong>Marks:</strong> 10th: {application.tenth_marks_percentage}% · 12th: {application.twelfth_marks_percentage}%
              </p>
              <p>
                <strong>Address:</strong> {application.address_line1}, {application.city} - {application.pincode}
              </p>
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-4 no-print">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[var(--depth-md)] overflow-hidden">
              <div className="relative h-36">
                <SafeImage
                  src={campusImages.counselling}
                  alt="Advisor support"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#081b2f]/90 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Need Changes or Updates?
                  </div>
                  <div className="text-sm font-extrabold">Speak with our admission desk</div>
                </div>
              </div>
              <div className="p-4 space-y-3 text-xs text-slate-600">
                <p>
                  Our advisors can assist with document updates, scholarship checks, and campus visits.
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href="tel:+919003324560"
                    className="min-h-[42px] rounded-full bg-[#0e3447] hover:bg-[#2459dc] text-white font-bold inline-flex items-center justify-center gap-2 tabular-nums transition-colors"
                  >
                    <FaPhoneAlt className="text-[11px]" aria-hidden="true" /> +91 90033 24560
                  </a>
                  <Link
                    to="/contact"
                    className="min-h-[42px] rounded-full border border-slate-200 text-[#081b2f] font-semibold inline-flex items-center justify-center"
                  >
                    Message Advisory Team
                  </Link>
                </div>
              </div>
            </div>
          </aside>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default ApplicationDetail;