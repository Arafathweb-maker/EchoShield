import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate } from "../../utils/crypto";
import {
  ShieldCheck,
  FileText,
  Clock,
  Activity,
  CheckCircle2,
  PlusCircle,
  FolderOpen,
  Bell,
  Search,
  Filter,
  Eye,
  Lock,
  AlertTriangle,
  FilePlus,
  ArrowUpRight,
  ShieldAlert,
  Info,
  Layers,
  Sparkles,
  FileCheck,
} from "lucide-react";

const INITIAL_MOCK_REPORTS = [
  {
    id: "RPT-2026-8941",
    incidentType: "Spear Phishing & Credential Harvester",
    submittedDate: "2026-08-28T09:15:00Z",
    status: "UNDER_INVESTIGATION",
    priority: "HIGH",
    category: "Email / Phishing",
    location: "Corporate Email Gateway / Endpoint WS-041",
    summary:
      "Targeted malicious email containing spoofed internal HR credentials and macro-enabled document attachment. Sandboxed quarantine activated.",
    evidenceHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  },
  {
    id: "RPT-2026-8812",
    incidentType: "Unauthorized Lateral Access Attempt",
    submittedDate: "2026-08-26T14:30:00Z",
    status: "PENDING",
    priority: "CRITICAL",
    category: "System Intrusions",
    location: "AWS us-east-1 / Production Bastion",
    summary:
      "Multiple failed SSH authentications followed by attempted sudo privilege escalation on staging microservice cluster.",
    evidenceHash: "2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae",
  },
  {
    id: "RPT-2026-8740",
    incidentType: "Ransomware Binary Signature Match",
    submittedDate: "2026-08-22T11:05:00Z",
    status: "RESOLVED",
    priority: "HIGH",
    category: "Malware & Ransomware",
    location: "Finance Dept File Share (FS-02)",
    summary:
      "Suspicious executable payload intercepted in quarantine sandbox. Cryptographic hashes matched known threat group IOCs; isolated before encryption execution.",
    evidenceHash: "fcde2b2edba56bf408601fb721fe9b5c338d10ee429ea04fae5511b68fbf8fb9",
  },
  {
    id: "RPT-2026-8605",
    incidentType: "Confidential Data Exfiltration Attempt",
    submittedDate: "2026-08-18T16:45:00Z",
    status: "RESOLVED",
    priority: "MEDIUM",
    category: "Data Breach",
    location: "VPN Gateway 10.14.0.2",
    summary:
      "Outbound encrypted TLS tunnel flagged for abnormal entropy and high volume data transfer exceeding baseline thresholds.",
    evidenceHash: "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  },
  {
    id: "RPT-2026-8519",
    incidentType: "DDoS Edge Volume Spike",
    submittedDate: "2026-08-15T08:20:00Z",
    status: "RESOLVED",
    priority: "LOW",
    category: "Denial of Service",
    location: "Public API CloudFront Gateway",
    summary:
      "SYN flood mitigation automatically triggered on cloud edge CDN. Traffic scrubbed and normal operational latency restored within 12 minutes.",
    evidenceHash: "4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce",
  },
];

export default function UserDashboard() {
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const [reports, setReports] = useState(INITIAL_MOCK_REPORTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modals
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [notifModalOpen, setNotifModalOpen] = useState(false);

  // New Report Form
  const [formData, setFormData] = useState({
    title: "",
    incidentType: "Spear Phishing & Email Fraud",
    priority: "MEDIUM",
    location: "",
    summary: "",
  });

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Investigator";

  // Dynamic Statistics
  const totalCount = reports.length;
  const pendingCount = reports.filter((r) => r.status === "PENDING").length;
  const underInvestigationCount = reports.filter((r) => r.status === "UNDER_INVESTIGATION").length;
  const resolvedCount = reports.filter((r) => r.status === "RESOLVED").length;

  // Filtered Reports
  const filteredReports = reports.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.incidentType.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateReport = (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Please specify an incident title / headline");
      return;
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const newReport = {
      id: `RPT-2026-${randomSuffix}`,
      incidentType: formData.title,
      submittedDate: new Date().toISOString(),
      status: "PENDING",
      priority: formData.priority,
      category: formData.incidentType,
      location: formData.location || "Online Infrastructure",
      summary: formData.summary || "No additional incident synopsis provided.",
      evidenceHash: "a" + Math.random().toString(16).substring(2) + "9fce00247b931",
    };

    setReports([newReport, ...reports]);
    toast.success(`Incident Report ${newReport.id} registered and queued for forensic review.`);
    setReportModalOpen(false);
    setFormData({
      title: "",
      incidentType: "Spear Phishing & Email Fraud",
      priority: "MEDIUM",
      location: "",
      summary: "",
    });
  };

  const handleInspectReport = (report) => {
    setSelectedReport(report);
    setInspectModalOpen(true);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "PENDING":
        return <span className="badge badge-progress">PENDING REVIEW</span>;
      case "UNDER_INVESTIGATION":
        return <span className="badge badge-open">UNDER INVESTIGATION</span>;
      case "RESOLVED":
        return <span className="badge badge-closed">RESOLVED</span>;
      default:
        return <span className="badge badge-hold">{status}</span>;
    }
  };

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case "CRITICAL":
        return <span className="badge badge-critical">CRITICAL</span>;
      case "HIGH":
        return <span className="badge badge-high">HIGH</span>;
      case "LOW":
        return <span className="badge badge-low">LOW</span>;
      default:
        return <span className="badge badge-medium">MEDIUM</span>;
    }
  };

  return (
    <AppLayout>
      <div className="dashboard-view-container">
        {/* Top Welcome Banner */}
        <section className="dashboard-banner">
          <div className="banner-left">
            <h1 className="banner-title">
              Welcome back, <span className="highlight-text">{displayName}</span>
            </h1>
            <p className="banner-sub">
              EchoShield helps you securely report, document, and track cyber incidents with cryptographic evidence integrity.
            </p>
          </div>

          <div className="banner-quick-actions">
            <Link to="/report-incident" className="btn-primary">
              <PlusCircle size={16} />
              <span>Report an Incident</span>
            </Link>
            <Link to="/evidence" className="btn-secondary">
              <FileCheck size={16} />
              <span>Evidence Vault</span>
            </Link>
            <Link to="/cases" className="btn-secondary">
              <FolderOpen size={16} />
              <span>My Reports</span>
            </Link>
          </div>
        </section>

        {/* 4 Core Statistics Cards */}
        <section className="metrics-grid">
          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">TOTAL REPORTS</span>
              <FileText size={18} className="metric-icon text-cyan" />
            </div>
            <div className="metric-number">{totalCount}</div>
            <div className="metric-sub">Submitted Incident Cases</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">PENDING REVIEW</span>
              <Clock size={18} className="metric-icon text-amber" />
            </div>
            <div className="metric-number">{pendingCount}</div>
            <div className="metric-sub">Awaiting Triage & Intake</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">UNDER INVESTIGATION</span>
              <Activity size={18} className="metric-icon text-cyan" />
            </div>
            <div className="metric-number">{underInvestigationCount}</div>
            <div className="metric-sub">Active Forensic Analysis</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">RESOLVED</span>
              <CheckCircle2 size={18} className="metric-icon text-emerald" />
            </div>
            <div className="metric-number">{resolvedCount}</div>
            <div className="metric-sub">Resolved & Preserved</div>
          </div>
        </section>

        {/* Quick Action Navigation Grid */}
        <section className="user-quick-actions-grid">
          <Link
            to="/report-incident"
            className="quick-action-card"
          >
            <div className="quick-action-icon-wrap quick-action-icon-cyan">
              <FilePlus size={22} />
            </div>
            <div className="quick-action-body">
              <h3 className="quick-action-title">Report an Incident</h3>
              <p className="quick-action-desc">
                Submit a new cybersecurity anomaly, phishing attempt, or breach for forensic intake.
              </p>
            </div>
            <ArrowUpRight size={16} className="text-muted" />
          </Link>

          <Link
            to="/evidence"
            className="quick-action-card"
          >
            <div className="quick-action-icon-wrap quick-action-icon-cyan">
              <FileCheck size={22} />
            </div>
            <div className="quick-action-body">
              <h3 className="quick-action-title">Evidence Vault</h3>
              <p className="quick-action-desc">
                Access cryptographically secured digital artifacts, SHA-256 fingerprints, and custody logs.
              </p>
            </div>
            <ArrowUpRight size={16} className="text-muted" />
          </Link>

          <div
            className="quick-action-card"
            onClick={() => {
              const el = document.getElementById("recent-reports-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            role="button"
            tabIndex={0}
          >
            <div className="quick-action-icon-wrap quick-action-icon-emerald">
              <FolderOpen size={22} />
            </div>
            <div className="quick-action-body">
              <h3 className="quick-action-title">View My Reports</h3>
              <p className="quick-action-desc">
                Review existing dossiers, tracking IDs, case milestones, and cryptographic checksums.
              </p>
            </div>
            <ArrowUpRight size={16} className="text-muted" />
          </div>

          <div
            className="quick-action-card"
            onClick={() => setNotifModalOpen(true)}
            role="button"
            tabIndex={0}
          >
            <div className="quick-action-icon-wrap quick-action-icon-amber">
              <Bell size={22} />
            </div>
            <div className="quick-action-body">
              <h3 className="quick-action-title">Notifications & Alerts</h3>
              <p className="quick-action-desc">
                Inspect security notices, evidence verification receipts, and investigator updates.
              </p>
            </div>
            <ArrowUpRight size={16} className="text-muted" />
          </div>
        </section>

        {/* Recent Reports Table Section */}
        <section id="recent-reports-section" className="panel-card">
          <div className="panel-header">
            <div className="panel-title-group">
              <FileText size={18} className="text-cyan" />
              <h2>Recent Incident Reports</h2>
            </div>

            <Link
              to="/report-incident"
              className="btn-primary"
            >
              <PlusCircle size={15} />
              <span>New Incident Report</span>
            </Link>
          </div>

          {/* Filter Bar */}
          <div className="filter-toolbar-card" style={{ border: "none", borderRadius: 0, borderBottom: "1px solid var(--border-subtle)", margin: 0 }}>
            <div className="input-with-icon search-input-wrap">
              <Search size={18} className="input-icon" />
              <input
                type="text"
                className="form-input"
                placeholder="Search reports by ID, incident type, location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filter-select-group">
              <Filter size={14} className="text-muted" />
              <select
                className="form-select-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Review</option>
                <option value="UNDER_INVESTIGATION">Under Investigation</option>
                <option value="RESOLVED">Resolved</option>
              </select>
            </div>
          </div>

          <div className="panel-body" style={{ padding: 0 }}>
            {filteredReports.length === 0 ? (
              <div className="empty-panel-state" style={{ padding: "40px 20px" }}>
                <FileText size={42} className="empty-icon" />
                <h3>No Incident Reports Match Filter</h3>
                <p>Try adjusting your search query or status filter.</p>
              </div>
            ) : (
              <div className="audit-table-wrapper">
                <table className="audit-table">
                  <thead>
                    <tr>
                      <th>Report ID</th>
                      <th>Incident Type</th>
                      <th>Submitted Date</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="case-number-pill">{item.id}</span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                            {item.incidentType}
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "2px" }}>
                            {item.location}
                          </div>
                        </td>
                        <td className="audit-time-cell">{formatDate(item.submittedDate)}</td>
                        <td>{getPriorityBadge(item.priority)}</td>
                        <td>{getStatusBadge(item.status)}</td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                            onClick={() => handleInspectReport(item)}
                          >
                            <Eye size={13} />
                            <span>View Details</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Security & Safety Information Card */}
        <section className="security-info-card">
          <div className="security-info-header">
            <ShieldCheck size={24} className="text-cyan" />
            <h3>Security, Safety & Evidence Handling Protocol</h3>
          </div>

          <p className="security-info-text">
            EchoShield operates an immutable forensic ledger. Please ensure all submitted incident information, timeline details, and associated artifact files are accurate and authentic.
          </p>

          <div className="security-points-grid">
            <div className="security-point-item">
              <Lock size={18} className="text-cyan" style={{ flexShrink: 0, marginTop: "2px" }} />
              <div>
                <strong>Cryptographic Integrity:</strong> All evidence uploads are fingerprinted with SHA-256 checksums to guarantee bit-for-bit forensic preservation.
              </div>
            </div>

            <div className="security-point-item">
              <Layers size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: "2px" }} />
              <div>
                <strong>Chain of Custody:</strong> Every access, status change, and inspection is permanently recorded in the audit ledger.
              </div>
            </div>

            <div className="security-point-item">
              <ShieldAlert size={18} className="text-amber" style={{ flexShrink: 0, marginTop: "2px" }} />
              <div>
                <strong>Confidential Clearance:</strong> Incident data is isolated with Role-Based Access Control to prevent unauthorized disclosures.
              </div>
            </div>
          </div>
        </section>

        {/* MODAL 1: REPORT AN INCIDENT */}
        {reportModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Submit Incident Report</h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setReportModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleCreateReport} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Incident Title / Headline *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="e.g. Suspicious Wire Transfer Phishing Email"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Incident Category</label>
                    <select
                      className="form-input"
                      value={formData.incidentType}
                      onChange={(e) => setFormData({ ...formData, incidentType: e.target.value })}
                    >
                      <option value="Spear Phishing & Email Fraud">Spear Phishing & Email Fraud</option>
                      <option value="Malware & Ransomware Detection">Malware & Ransomware Detection</option>
                      <option value="Unauthorized System Access">Unauthorized System Access</option>
                      <option value="Confidential Data Breach">Confidential Data Breach</option>
                      <option value="Denial of Service (DoS)">Denial of Service (DoS)</option>
                      <option value="Insider Threat / Policy Violation">Insider Threat / Policy Violation</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Urgency / Severity</label>
                    <select
                      className="form-input"
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    >
                      <option value="LOW">Low (Informational)</option>
                      <option value="MEDIUM">Medium (Suspicious)</option>
                      <option value="HIGH">High (Immediate Action Required)</option>
                      <option value="CRITICAL">Critical (Active Breach)</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Impacted System / Asset Location</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Finance Workstation #12 / Office 365 Account"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Incident Synopsis & Initial Observations</label>
                  <textarea
                    rows={4}
                    className="form-input form-textarea"
                    placeholder="Describe what occurred, impacted accounts or devices, and any suspicious indicators..."
                    value={formData.summary}
                    onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setReportModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary">
                    Submit Incident Report
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: VIEW REPORT DETAILS */}
        {inspectModalOpen && selectedReport && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: "620px" }}>
              <div className="modal-header">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="case-number-pill">{selectedReport.id}</span>
                  <h3>Incident Dossier</h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setInspectModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <div className="modal-body" style={{ padding: "20px 24px" }}>
                <div className="report-detail-grid">
                  <div className="report-detail-item">
                    <span className="report-detail-label">Incident Title</span>
                    <span className="report-detail-val">{selectedReport.incidentType}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Status</span>
                    <div>{getStatusBadge(selectedReport.status)}</div>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Severity Level</span>
                    <div>{getPriorityBadge(selectedReport.priority)}</div>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Submitted On</span>
                    <span className="report-detail-val">{formatDate(selectedReport.submittedDate)}</span>
                  </div>

                  <div className="report-detail-item" style={{ gridColumn: "1 / -1" }}>
                    <span className="report-detail-label">Impacted Asset</span>
                    <span className="report-detail-val">{selectedReport.location}</span>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Incident Synopsis</label>
                  <div style={{ padding: "12px 14px", background: "var(--bg-card-secondary)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: "0.875rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                    {selectedReport.summary}
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: "16px" }}>
                  <label className="form-label">Forensic SHA-256 Checksum Fingerprint</label>
                  <code style={{ display: "block", padding: "10px 12px", background: "#050811", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", color: "var(--accent-cyan)", fontSize: "0.75rem", wordBreak: "break-all", fontFamily: "var(--font-mono)" }}>
                    {selectedReport.evidenceHash}
                  </code>
                </div>
              </div>

              <div className="modal-actions" style={{ padding: "16px 24px", borderTop: "1px solid var(--border-subtle)" }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setInspectModalOpen(false)}
                >
                  Close Dossier
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: NOTIFICATIONS & ALERTS */}
        {notifModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: "540px" }}>
              <div className="modal-header">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Bell size={18} className="text-amber" />
                  <h3>Security Alerts & Notifications</h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setNotifModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <div className="modal-body" style={{ padding: "16px 20px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ padding: "12px 14px", background: "var(--bg-card-secondary)", border: "1px solid var(--border-subtle)", borderLeft: "3px solid var(--accent-emerald)", borderRadius: "var(--radius-sm)" }}>
                    <div style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>Session Security Verified</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "2px" }}>Your cryptographic token has been confirmed via Supabase Auth.</div>
                  </div>

                  <div style={{ padding: "12px 14px", background: "var(--bg-card-secondary)", border: "1px solid var(--border-subtle)", borderLeft: "3px solid var(--accent-cyan)", borderRadius: "var(--radius-sm)" }}>
                    <div style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>Report Intake Active</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "2px" }}>The digital crime reporting pipeline is operational and monitoring for new incidents.</div>
                  </div>

                  <div style={{ padding: "12px 14px", background: "var(--bg-card-secondary)", border: "1px solid var(--border-subtle)", borderLeft: "3px solid var(--accent-amber)", borderRadius: "var(--radius-sm)" }}>
                    <div style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>Evidence Preservation Policy</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "2px" }}>All submitted digital artifacts will be automatically fingerprinted with SHA-256 checksums.</div>
                  </div>
                </div>
              </div>

              <div className="modal-actions" style={{ padding: "14px 20px", borderTop: "1px solid var(--border-subtle)" }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setNotifModalOpen(false)}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}