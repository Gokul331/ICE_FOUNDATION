import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  getApplicationAccessPhone,
  getMyApplications,
  requestApplicationAccessCode,
  signOutApplicationAccess,
  verifyApplicationAccessCode,
} from "../services/api";
import Navbar from "./Navbar";
import Footer from "./Footer";
import "../styles/myapplication.css";

const MotionArticle = motion.article;

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const statusLabel = (status) => ({
  new: "Submitted",
  contacted: "In review",
  admitted: "Admitted",
  rejected: "Closed",
}[String(status ?? "").toLowerCase()] ?? "Submitted");

function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const restoreAccess = async () => {
      try {
        const verifiedPhone = await getApplicationAccessPhone();
        if (!active) return;
        if (verifiedPhone) {
          setPhone(verifiedPhone);
          setAuthenticated(true);
          const records = await getMyApplications();
          if (active) setApplications(records);
        }
      } catch (requestError) {
        if (active) setError(requestError.message || "Could not load your applications.");
      } finally {
        if (active) setLoading(false);
      }
    };
    restoreAccess();
    return () => { active = false; };
  }, []);

  const handleRequestCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const requestedPhone = await requestApplicationAccessCode(phone);
      setPhone(requestedPhone);
      setOtpRequested(true);
      setNotice(`A verification code was sent to +91 ${requestedPhone}.`);
    } catch (requestError) {
      setError(requestError.message || "Could not send a verification code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await verifyApplicationAccessCode(phone, code);
      setAuthenticated(true);
      setOtpRequested(false);
      setCode("");
      setApplications(await getMyApplications());
      setNotice("Phone verified. Your applications are shown below.");
    } catch (verificationError) {
      setError(verificationError.message || "Could not verify the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setError("");
    try {
      await signOutApplicationAccess();
      setApplications([]);
      setPhone("");
      setCode("");
      setOtpRequested(false);
      setAuthenticated(false);
      setNotice("You have been signed out.");
    } catch (signOutError) {
      setError(signOutError.message || "Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const filteredApplications = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter((application) =>
      [application.application_id, application.college_name, application.course_name]
        .some((value) => String(value ?? "").toLowerCase().includes(query))
    );
  }, [applications, searchTerm]);

  return (
    <div className="myapps-page-premium">
      <Navbar />
      <section className="myapps-hero">
        <div className="container">
          <div className="myapps-hero-content">
            <div className="section-label-premium"><span className="label-dot" /> Application tracking</div>
            <h1>My <span className="title-highlight">Applications</span></h1>
            <p>Verify your phone number to securely view your submitted applications.</p>
          </div>
        </div>
      </section>

      <main className="myapps-content">
        <div className="container">
          {loading && !authenticated && (
            <div className="application-list-loading" role="status">Checking your verified phone session...</div>
          )}

          {!authenticated && !loading && (
            <section className="application-access-card" aria-labelledby="application-access-title">
              <div>
                <span className="application-access-kicker">Private application access</span>
                <h2 id="application-access-title">{otpRequested ? "Enter your verification code" : "Verify your phone number"}</h2>
                <p>
                  {otpRequested
                    ? `We sent a one-time code to +91 ${phone}.`
                    : "We’ll send a one-time code to the mobile number used on your application."}
                </p>
              </div>

              {otpRequested ? (
                <form className="application-access-form" onSubmit={handleVerifyCode}>
                  <label htmlFor="application-otp">SMS verification code</label>
                  <input
                    id="application-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
                    required
                  />
                  <div className="application-access-actions">
                    <button className="btn-dark" type="submit" disabled={busy || code.length < 4}>
                      {busy ? "Verifying..." : "Verify and continue"}
                    </button>
                    <button
                      className="application-access-text-button"
                      type="button"
                      onClick={() => { setOtpRequested(false); setCode(""); setError(""); setNotice(""); }}
                      disabled={busy}
                    >
                      Change number
                    </button>
                  </div>
                </form>
              ) : (
                <form className="application-access-form" onSubmit={handleRequestCode}>
                  <label htmlFor="application-phone">Mobile number</label>
                  <div className="application-phone-input">
                    <span aria-hidden="true">+91</span>
                    <input
                      id="application-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      value={phone.replace(/\D/g, "").slice(-10)}
                      onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                      required
                    />
                  </div>
                  <button className="btn-dark" type="submit" disabled={busy || phone.replace(/\D/g, "").length !== 10}>
                    {busy ? "Sending code..." : "Send verification code"}
                  </button>
                </form>
              )}
              {error && <p className="application-access-message is-error" role="alert">{error}</p>}
              {notice && <p className="application-access-message" role="status">{notice}</p>}
            </section>
          )}

          {authenticated && (
            <>
              <div className="application-list-heading">
                <div>
                  <span className="application-access-kicker">Verified phone</span>
                  <h2>Applications linked to +{phone.replace(/\D/g, "")}</h2>
                </div>
                <button className="application-access-text-button" type="button" onClick={handleSignOut} disabled={busy}>
                  Sign out
                </button>
              </div>

              {error && <p className="application-access-message is-error" role="alert">{error}</p>}
              {notice && <p className="application-access-message" role="status">{notice}</p>}

              {loading ? (
                <div className="application-list-loading" role="status">Loading your applications...</div>
              ) : error ? (
                <p className="application-access-message is-error" role="alert">{error}</p>
              ) : applications.length === 0 ? (
                <div className="empty-state-premium application-empty-state">
                  <div className="empty-icon-large" aria-hidden="true">▤</div>
                  <h3>No applications found</h3>
                  <p>No submitted applications were found for this verified mobile number.</p>
                  <button onClick={() => navigate("/colleges")} className="btn-premium-action">Browse colleges</button>
                </div>
              ) : (
                <>
                  <div className="application-list-toolbar">
                    <p>{applications.length} application{applications.length === 1 ? "" : "s"} found</p>
                    <label className="application-list-search">
                      <span className="sr-only">Search applications</span>
                      <input
                        type="search"
                        placeholder="Search college, course or ID"
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                      />
                    </label>
                  </div>
                  <div className="myapps-list-grid">
                    {filteredApplications.map((application) => (
                      <MotionArticle
                        key={application.application_id}
                        className="app-card-premium"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        <div className="app-card-header">
                          <span className="app-id-pill">Ref: {application.application_id}</span>
                          <span className="status-badge-premium status-submitted">
                            {statusLabel(application.status)}
                          </span>
                        </div>
                        <div className="app-card-body">
                          <h3>{application.college_name || "College not specified"}</h3>
                          <p className="course-name">{application.course_name || "Course not specified"}</p>
                          {application.department_name && <p className="dept-name">{application.department_name}</p>}
                          <div className="app-meta-grid">
                            <div className="meta-item">
                              <label>Submitted</label>
                              <span>{formatDate(application.created_at)}</span>
                            </div>
                            <div className="meta-item">
                              <label>Location</label>
                              <span>{[application.college_city, application.college_state].filter(Boolean).join(", ") || "Not specified"}</span>
                            </div>
                          </div>
                        </div>
                        <div className="app-card-footer">
                          <Link
                            className="btn-view-details"
                            to={`/applications/${encodeURIComponent(application.application_id)}`}
                          >
                            View application details
                          </Link>
                        </div>
                      </MotionArticle>
                    ))}
                    {filteredApplications.length === 0 && (
                      <p className="application-no-results">No applications match that search.</p>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default MyApplications;
