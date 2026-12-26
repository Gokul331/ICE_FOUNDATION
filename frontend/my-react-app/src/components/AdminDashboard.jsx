import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FaCheckCircle,
  FaChevronDown,
  FaChevronUp,
  FaDownload,
  FaExclamationTriangle,
  FaFileExcel,
  FaSearch,
  FaSignOutAlt,
  FaStar,
  FaSyncAlt,
  FaUniversity,
  FaUsers,
} from 'react-icons/fa';
import Navbar, { BrandCrest } from './Navbar';
import Footer from './Footer';
import { downloadApplicationsWorkbook, downloadCollegesWorkbook } from '../utils/excelExport';
import { isSupabaseConfigured } from '../services/supabase';
import {
  adminListApplications,
  adminListCollegesMeta,
  adminUpdateApplicationStatus,
  adminUpdateCollegeMeta,
  getStaffSession,
  staffSignIn,
  staffSignOut,
} from '../services/api';

const STATUS_OPTIONS = ['new', 'contacted', 'admitted', 'rejected'];

const STATUS_STYLES = {
  new: 'bg-blue-50 text-blue-700 border-blue-200',
  contacted: 'bg-amber-50 text-amber-800 border-amber-200',
  admitted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// RFC-4180 CSV escaping with spreadsheet formula-injection neutralization
const escapeCsvCell = (value) => {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

const exportApplicationsToCsv = (rows) => {
  const headers = [
    'Application ID',
    'Submitted Date',
    'Status',
    'First Name',
    'Last Name',
    'Gender',
    'Date of Birth',
    'Mobile Number',
    'Email ID',
    'Community',
    'Blood Group',
    'Father Name',
    'Father Mobile',
    'Mother Name',
    'Mother Mobile',
    'Address Line 1',
    'Address Line 2',
    'City',
    'Pincode',
    '10th %',
    '12th %',
    'Diploma %',
    'UG %',
    'College Name',
    'College District',
    'Course Name',
    'Category',
    'Degree Type',
    'Reference Name',
    'Staff Notes',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    const line = [
      r.application_id,
      formatDate(r.created_at),
      r.status || 'new',
      r.first_name,
      r.last_name,
      r.gender,
      r.date_of_birth,
      r.mobile_number,
      r.email_id,
      r.community,
      r.blood_group,
      r.father_name,
      r.father_mobile,
      r.mother_name,
      r.mother_mobile,
      r.address_line1,
      r.address_line2,
      r.city,
      r.pincode,
      r.tenth_marks_percentage,
      r.twelfth_marks_percentage,
      r.diploma_marks_percentage,
      r.ug_marks_percentage,
      r.college_name,
      r.college_city,
      r.course_name,
      r.selected_category,
      r.selected_degree_type,
      r.reference_name,
      r.staff_notes,
    ];
    lines.push(line.map(escapeCsvCell).join(','));
  }

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `levelup_applications_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const describeAdminError = (err) => {
  const code = String(err?.code ?? '');
  const msg = String(err?.message ?? '');
  if (code === '42501' || /unauthorized/i.test(msg)) {
    return 'Your account is signed in, but it is not listed in public.staff_users yet. Ask an administrator to add your user ID in Supabase.';
  }
  if (code === 'PGRST202' || code === '42883') {
    return 'The staff dashboard database functions are not installed yet. Run Section 8 of supabase/schema.sql in your Supabase SQL Editor.';
  }
  return msg || 'Something went wrong while contacting the server.';
};

function AdminDashboard() {
  const previewMode = !isSupabaseConfigured;

  const [session, setSession] = useState(null);
  const [authChecking, setAuthChecking] = useState(!previewMode);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState('applications');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // Applications state
  const [applications, setApplications] = useState([]);
  const [appSearch, setAppSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedAppId, setExpandedAppId] = useState(null);
  const [notesDraft, setNotesDraft] = useState({});
  const [savingAppId, setSavingAppId] = useState(null);
  const [savedAppId, setSavedAppId] = useState(null);

  // Colleges state
  const [colleges, setColleges] = useState([]);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [collegeLimit, setCollegeLimit] = useState(40);
  const [collegeDrafts, setCollegeDrafts] = useState({});
  const [savingCollegeId, setSavingCollegeId] = useState(null);
  const [savedCollegeId, setSavedCollegeId] = useState(null);

  // Auto-download Excel when new applications arrive
  const [autoExcelOnNew, setAutoExcelOnNew] = useState(() => {
    try {
      return localStorage.getItem('levelup_admin_auto_excel') === 'true';
    } catch {
      return false;
    }
  });
  const knownAppIdsRef = useRef(null);

  const toggleAutoExcel = () => {
    setAutoExcelOnNew((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('levelup_admin_auto_excel', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const [apps, cols] = await Promise.all([
        adminListApplications(),
        adminListCollegesMeta(),
      ]);

      const prevIds = knownAppIdsRef.current;
      const currentIds = new Set(apps.map((a) => a.application_id));
      if (prevIds && autoExcelOnNew) {
        const hasNew = apps.some((a) => !prevIds.has(a.application_id));
        if (hasNew) {
          downloadApplicationsWorkbook(apps, 'LevelUp_Applications_Auto').catch(() => {});
        }
      }
      knownAppIdsRef.current = currentIds;

      setApplications(apps);
      setColleges(cols);

      const drafts = {};
      for (const c of cols) {
        drafts[String(c.id)] = {
          short_name: c.short_name || '',
          is_featured: Boolean(c.is_featured),
          is_partner: Boolean(c.is_partner),
          fees_range: c.fees_range || '',
          is_active: c.is_active !== false,
        };
      }
      setCollegeDrafts(drafts);

      const noteMap = {};
      for (const a of apps) {
        noteMap[a.application_id] = a.staff_notes || '';
      }
      setNotesDraft(noteMap);
    } catch (err) {
      setDataError(describeAdminError(err));
    } finally {
      setLoadingData(false);
    }
  }, [autoExcelOnNew]);

  useEffect(() => {
    if (previewMode) {
      loadDashboardData();
      return;
    }
    let active = true;
    (async () => {
      try {
        const s = await getStaffSession();
        if (!active) return;
        setSession(s);
        if (s) await loadDashboardData();
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [previewMode, loadDashboardData]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setLoginError('');
    setSigningIn(true);
    try {
      const s = await staffSignIn(loginEmail, loginPassword);
      setSession(s);
      setLoginPassword('');
      await loadDashboardData();
    } catch (err) {
      setLoginError(err?.message || 'Unable to sign in. Check your email and password.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await staffSignOut();
    } finally {
      setSession(null);
      setApplications([]);
      setColleges([]);
      setDataError('');
    }
  };

  const filteredApplications = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((a) => {
      const st = String(a.status || 'new').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        a.application_id,
        a.first_name,
        a.last_name,
        a.mobile_number,
        a.email_id,
        a.college_name,
        a.course_name,
        a.college_city,
        a.community,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [applications, appSearch, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = { all: applications.length, new: 0, contacted: 0, admitted: 0, rejected: 0 };
    for (const a of applications) {
      const st = String(a.status || 'new').toLowerCase();
      if (counts[st] !== undefined) counts[st] += 1;
    }
    return counts;
  }, [applications]);

  const handleUpdateApplication = async (appId, status, notesOverride) => {
    setSavingAppId(appId);
    setDataError('');
    try {
      const updated = await adminUpdateApplicationStatus(
        appId,
        status,
        notesOverride !== undefined ? notesOverride : undefined
      );
      setApplications((prev) =>
        prev.map((row) => (row.application_id === appId ? { ...row, ...updated } : row))
      );
      setSavedAppId(appId);
      setTimeout(() => {
        setSavedAppId((cur) => (cur === appId ? null : cur));
      }, 2200);
    } catch (err) {
      setDataError(describeAdminError(err));
    } finally {
      setSavingAppId(null);
    }
  };

  const filteredColleges = useMemo(() => {
    const q = collegeSearch.trim().toLowerCase();
    return colleges.filter((c) => {
      const draft = collegeDrafts[String(c.id)] || c;
      if (featuredOnly && !draft.is_featured) return false;
      if (!q) return true;
      const haystack = [c.name, c.district, c.institution_type]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [colleges, collegeDrafts, collegeSearch, featuredOnly]);

  const visibleColleges = filteredColleges.slice(0, collegeLimit);

  const updateDraftField = (collegeId, field, value) => {
    const key = String(collegeId);
    setCollegeDrafts((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveCollege = async (collegeId) => {
    const key = String(collegeId);
    const draft = collegeDrafts[key];
    if (!draft) return;
    setSavingCollegeId(key);
    setDataError('');
    try {
      const updated = await adminUpdateCollegeMeta(collegeId, draft);
      setColleges((prev) =>
        prev.map((c) => (String(c.id) === key ? { ...c, ...updated } : c))
      );
      setSavedCollegeId(key);
      setTimeout(() => {
        setSavedCollegeId((cur) => (cur === key ? null : cur));
      }, 2200);
    } catch (err) {
      setDataError(describeAdminError(err));
    } finally {
      setSavingCollegeId(null);
    }
  };

  const showDashboard = previewMode || Boolean(session);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] text-slate-900">
      <Navbar />

      {/* Header Band */}
      <section className="dark-sculpt-band pt-28 pb-10 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2.5 mb-2.5">
              <img
                src="/favicon-192.png"
                alt="LevelUp Crest"
                decoding="async"
                className="w-8 h-8 rounded-lg ring-1 ring-amber-400/30 shadow-md"
              />
              <BrandCrest className="h-7 sm:h-8" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300 border-l border-white/20 pl-2.5">
                Admissions Desk
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Staff Admin Dashboard
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
              Review submitted student applications, export records to CSV, and manage featured colleges and fees ranges.
            </p>
          </div>
          {showDashboard && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={loadDashboardData}
                disabled={loadingData}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white transition-colors disabled:opacity-60"
              >
                <FaSyncAlt className={loadingData ? 'animate-spin' : ''} />
                Refresh
              </button>
              {!previewMode && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-sm font-bold transition-colors"
                >
                  <FaSignOutAlt />
                  Sign Out
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {previewMode && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex items-start gap-3">
            <FaExclamationTriangle className="text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Local Preview Mode</p>
              <p className="text-amber-900/90 mt-0.5">
                Showing applications and college settings saved in this browser only. Connect Supabase and configure your staff account in <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">public.staff_users</code> for live team access.
              </p>
            </div>
          </div>
        )}

        {authChecking ? (
          <div className="corner-frame-card p-12 text-center text-slate-600">
            Checking staff session…
          </div>
        ) : !showDashboard ? (
          <div className="max-w-md mx-auto corner-frame-card p-6 sm:p-8">
            <div className="flex items-center gap-3.5 mb-5">
              <img
                src="/favicon-192.png"
                alt="LevelUp Consultancy"
                decoding="async"
                className="w-12 h-12 rounded-xl ring-1 ring-amber-400/30 shadow-md shrink-0"
              />
              <div>
                <h2 className="text-xl font-bold text-[#081b2f]">Staff Sign In</h2>
                <p className="text-xs text-slate-500">
                  Authorized LevelUp team accounts only
                </p>
              </div>
            </div>

            {loginError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {loginError}
              </div>
            )}

            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label
                  htmlFor="staff-email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Staff Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="info@levelup-consultancy.org"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#2459dc] focus:outline-none focus:ring-2 focus:ring-[#2459dc]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-password"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="staff-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#2459dc] focus:outline-none focus:ring-2 focus:ring-[#2459dc]/20"
                />
              </div>

              <button
                type="submit"
                disabled={signingIn}
                className="w-full rounded-lg bg-[#081b2f] hover:bg-[#0e3447] text-white font-bold py-2.5 text-sm transition-colors disabled:opacity-60"
              >
                {signingIn ? 'Signing in…' : 'Sign In to Dashboard'}
              </button>
            </form>

            <p className="mt-5 text-xs text-slate-500 leading-relaxed">
              Staff accounts are managed in Supabase Authentication and authorized via the <code className="font-mono bg-slate-100 px-1 rounded">public.staff_users</code> table.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {dataError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-start gap-3">
                <FaExclamationTriangle className="text-rose-600 mt-0.5 shrink-0" />
                <span>{dataError}</span>
              </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="corner-frame-card p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Applications
                </p>
                <p className="mt-1.5 text-3xl font-extrabold text-[#081b2f] tabular-nums">
                  {statusCounts.all}
                </p>
              </div>
              <div className="corner-frame-card p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  New Enquiries
                </p>
                <p className="mt-1.5 text-3xl font-extrabold text-blue-700 tabular-nums">
                  {statusCounts.new}
                </p>
              </div>
              <div className="corner-frame-card p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Contacted
                </p>
                <p className="mt-1.5 text-3xl font-extrabold text-amber-700 tabular-nums">
                  {statusCounts.contacted}
                </p>
              </div>
              <div className="corner-frame-card p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Admitted
                </p>
                <p className="mt-1.5 text-3xl font-extrabold text-emerald-700 tabular-nums">
                  {statusCounts.admitted}
                </p>
              </div>
            </div>

            {/* Tab Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('applications')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
                    activeTab === 'applications'
                      ? 'bg-[#081b2f] text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <FaUsers />
                  Applications ({applications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('colleges')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
                    activeTab === 'colleges'
                      ? 'bg-[#081b2f] text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <FaUniversity />
                  Featured Colleges & Fees ({colleges.length})
                </button>
              </div>

              {activeTab === 'applications' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoExcelOnNew}
                      onChange={toggleAutoExcel}
                      className="h-3.5 w-3.5 accent-emerald-700"
                    />
                    Auto-download Excel on new
                  </label>
                  <button
                    type="button"
                    onClick={() => downloadApplicationsWorkbook(filteredApplications)}
                    disabled={filteredApplications.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors disabled:opacity-50"
                  >
                    <FaFileExcel />
                    Export Excel ({filteredApplications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => exportApplicationsToCsv(filteredApplications)}
                    disabled={filteredApplications.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#081b2f] text-sm font-bold transition-colors disabled:opacity-50"
                  >
                    <FaDownload />
                    Export CSV ({filteredApplications.length})
                  </button>
                </div>
              )}

              {activeTab === 'colleges' && (
                <button
                  type="button"
                  onClick={() => downloadCollegesWorkbook(filteredColleges)}
                  disabled={filteredColleges.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors disabled:opacity-50"
                >
                  <FaFileExcel />
                  Export Colleges (.xlsx)
                </button>
              )}
            </div>

            {/* Applications Tab */}
            {activeTab === 'applications' && (
              <div className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                    <input
                      type="text"
                      value={appSearch}
                      onChange={(e) => setAppSearch(e.target.value)}
                      placeholder="Search by student, phone, email, college, or ID…"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 focus:border-[#2459dc] focus:outline-none focus:ring-2 focus:ring-[#2459dc]/20"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {['all', ...STATUS_OPTIONS].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border transition-colors ${
                          statusFilter === st
                            ? 'bg-[#2459dc] text-white border-[#2459dc]'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {st} ({statusCounts[st] ?? 0})
                      </button>
                    ))}
                  </div>
                </div>

                {loadingData ? (
                  <div className="corner-frame-card p-10 text-center text-slate-500">
                    Loading applications…
                  </div>
                ) : filteredApplications.length === 0 ? (
                  <div className="corner-frame-card p-10 text-center text-slate-500">
                    No applications match the current filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredApplications.map((app) => {
                      const isExpanded = expandedAppId === app.application_id;
                      const currentStatus = String(app.status || 'new').toLowerCase();
                      const fullName = [app.first_name, app.last_name].filter(Boolean).join(' ') || 'Unnamed Student';
                      return (
                        <div key={app.application_id} className="corner-frame-card overflow-hidden">
                          <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#081b2f] bg-slate-100 px-2 py-0.5 rounded">
                                  {app.application_id}
                                </span>
                                <span
                                  className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded border ${
                                    STATUS_STYLES[currentStatus] || STATUS_STYLES.new
                                  }`}
                                >
                                  {currentStatus}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {formatDate(app.created_at)}
                                </span>
                              </div>
                              <h3 className="mt-1.5 text-base font-bold text-[#081b2f] truncate">
                                {fullName}
                              </h3>
                              <p className="text-sm text-slate-600 truncate">
                                {app.college_name} — <span className="font-medium text-slate-800">{app.course_name}</span>
                              </p>
                              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                                +91 {app.mobile_number} · {app.email_id}
                                {app.community ? ` · ${app.community}` : ''}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                              <select
                                value={currentStatus}
                                disabled={savingAppId === app.application_id}
                                onChange={(e) =>
                                  handleUpdateApplication(app.application_id, e.target.value)
                                }
                                aria-label={`Update status for ${fullName}`}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-slate-800 focus:border-[#2459dc] focus:outline-none"
                              >
                                {STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>

                              {savedAppId === app.application_id && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <FaCheckCircle /> Saved
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedAppId(isExpanded ? null : app.application_id)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                              >
                                Details {isExpanded ? <FaChevronUp /> : <FaChevronDown />}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                              <div className="space-y-1">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                  Parents & Contact
                                </p>
                                <p>
                                  <span className="text-slate-500">Father:</span>{' '}
                                  {app.father_name || '—'} {app.father_mobile ? `(${app.father_mobile})` : ''}
                                </p>
                                <p>
                                  <span className="text-slate-500">Mother:</span>{' '}
                                  {app.mother_name || '—'} {app.mother_mobile ? `(${app.mother_mobile})` : ''}
                                </p>
                                <p>
                                  <span className="text-slate-500">City:</span>{' '}
                                  {[app.address_line1, app.city, app.pincode].filter(Boolean).join(', ') || '—'}
                                </p>
                              </div>

                              <div className="space-y-1">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                  Academic Scores
                                </p>
                                <p className="tabular-nums">
                                  <span className="text-slate-500">10th:</span> {app.tenth_marks_percentage ?? '—'}% ·{' '}
                                  <span className="text-slate-500">12th:</span> {app.twelfth_marks_percentage ?? '—'}%
                                </p>
                                <p className="tabular-nums">
                                  <span className="text-slate-500">Diploma:</span> {app.diploma_marks_percentage ?? '—'}% ·{' '}
                                  <span className="text-slate-500">UG:</span> {app.ug_marks_percentage ?? '—'}%
                                </p>
                                <p>
                                  <span className="text-slate-500">Reference:</span> {app.reference_name || '—'}
                                </p>
                              </div>

                              <div className="space-y-2">
                                <label
                                  htmlFor={`notes-${app.application_id}`}
                                  className="block text-xs font-bold uppercase tracking-wider text-slate-500"
                                >
                                  Internal Staff Notes
                                </label>
                                <textarea
                                  id={`notes-${app.application_id}`}
                                  rows={2}
                                  value={notesDraft[app.application_id] ?? ''}
                                  onChange={(e) =>
                                    setNotesDraft((prev) => ({
                                      ...prev,
                                      [app.application_id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Call notes, scholarship eligibility, follow-up date…"
                                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#2459dc] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={savingAppId === app.application_id}
                                  onClick={() =>
                                    handleUpdateApplication(
                                      app.application_id,
                                      currentStatus,
                                      notesDraft[app.application_id] ?? ''
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#081b2f] hover:bg-[#0e3447] text-white text-xs font-bold transition-colors disabled:opacity-60"
                                >
                                  Save Note
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Featured Colleges & Fees Tab */}
            {activeTab === 'colleges' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
                    <input
                      type="text"
                      value={collegeSearch}
                      onChange={(e) => {
                        setCollegeSearch(e.target.value);
                        setCollegeLimit(40);
                      }}
                      placeholder="Search colleges by name, district, or type…"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 focus:border-[#2459dc] focus:outline-none focus:ring-2 focus:ring-[#2459dc]/20"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setFeaturedOnly((v) => !v)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-bold uppercase tracking-wide transition-colors ${
                      featuredOnly
                        ? 'bg-amber-400 text-[#081b2f] border-amber-400'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <FaStar />
                    Featured Only
                  </button>
                </div>

                {loadingData ? (
                  <div className="corner-frame-card p-10 text-center text-slate-500">
                    Loading colleges…
                  </div>
                ) : visibleColleges.length === 0 ? (
                  <div className="corner-frame-card p-10 text-center text-slate-500">
                    No colleges match your search.
                  </div>
                ) : (
                  <div className="corner-frame-card overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#081b2f] text-white text-xs uppercase tracking-wider">
                        <tr>
                          <th className="px-4 py-3 font-bold">College</th>
                          <th className="px-4 py-3 font-bold">Short Name</th>
                          <th className="px-4 py-3 font-bold">District</th>
                          <th className="px-4 py-3 font-bold">Partner</th>
                          <th className="px-4 py-3 font-bold">Featured</th>
                          <th className="px-4 py-3 font-bold">Active</th>
                          <th className="px-4 py-3 font-bold">Fees Range</th>
                          <th className="px-4 py-3 font-bold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {visibleColleges.map((c) => {
                          const key = String(c.id);
                          const draft = collegeDrafts[key] || {
                            short_name: c.short_name || '',
                            is_featured: Boolean(c.is_featured),
                            is_partner: Boolean(c.is_partner),
                            fees_range: c.fees_range || '',
                            is_active: c.is_active !== false,
                          };
                          return (
                            <tr key={key} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-[#081b2f] max-w-xs truncate" title={c.name}>
                                  {c.name}
                                </p>
                                {c.institution_type && (
                                  <p className="text-xs text-slate-500">{c.institution_type}</p>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="text"
                                  maxLength={12}
                                  value={draft.short_name}
                                  onChange={(e) => updateDraftField(c.id, 'short_name', e.target.value)}
                                  placeholder="e.g. KCT"
                                  aria-label={`Short name for ${c.name}`}
                                  className="w-24 rounded-md border border-slate-300 px-2 py-1.5 text-xs font-bold uppercase text-slate-900 focus:border-[#2459dc] focus:outline-none"
                                />
                              </td>
                              <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                                {c.district || '—'}
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => updateDraftField(c.id, 'is_partner', !draft.is_partner)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold transition-colors ${
                                    draft.is_partner
                                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                                      : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}
                                >
                                  {draft.is_partner ? 'Partner' : 'No'}
                                </button>
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => updateDraftField(c.id, 'is_featured', !draft.is_featured)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold transition-colors ${
                                    draft.is_featured
                                      ? 'bg-amber-100 border-amber-300 text-amber-900'
                                      : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}
                                >
                                  <FaStar className={draft.is_featured ? 'text-amber-500' : 'text-slate-300'} />
                                  {draft.is_featured ? 'Yes' : 'No'}
                                </button>
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="checkbox"
                                  checked={Boolean(draft.is_active)}
                                  onChange={(e) => updateDraftField(c.id, 'is_active', e.target.checked)}
                                  aria-label={`Active status for ${c.name}`}
                                  className="h-4 w-4 accent-[#081b2f] cursor-pointer"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="text"
                                  maxLength={120}
                                  value={draft.fees_range}
                                  onChange={(e) => updateDraftField(c.id, 'fees_range', e.target.value)}
                                  placeholder="e.g. ₹75,000 - ₹1.5L / yr"
                                  className="w-52 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#2459dc] focus:outline-none"
                                />
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  disabled={savingCollegeId === key}
                                  onClick={() => handleSaveCollege(c.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#081b2f] hover:bg-[#0e3447] text-white text-xs font-bold transition-colors disabled:opacity-60"
                                >
                                  {savedCollegeId === key ? (
                                    <>
                                      <FaCheckCircle className="text-amber-300" /> Saved
                                    </>
                                  ) : savingCollegeId === key ? (
                                    'Saving…'
                                  ) : (
                                    'Save'
                                  )}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {filteredColleges.length > collegeLimit && (
                      <div className="p-4 border-t border-slate-200 bg-slate-50 text-center">
                        <button
                          type="button"
                          onClick={() => setCollegeLimit((n) => n + 40)}
                          className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-[#081b2f]"
                        >
                          Show more ({filteredColleges.length - collegeLimit} remaining)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default AdminDashboard;
