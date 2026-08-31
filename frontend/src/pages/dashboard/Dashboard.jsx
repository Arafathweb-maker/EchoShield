import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import caseService from "../../services/caseService";
import evidenceService from "../../services/evidenceService";
import auditService from "../../services/auditService";
import AppLayout from "../../components/layout/AppLayout";
import UserDashboard from "../user/UserDashboard";
import {
  ShieldCheck,
  Briefcase,
  FolderOpen,
  FileCheck,
  Activity,
  PlusCircle,
  Upload,
  Search,
  ChevronRight,
  Clock,
  CheckCircle,
  AlertCircle,
  FileText,
  Lock,
} from "lucide-react";

export default function Dashboard() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  if (userRole === "USER") {
    return <UserDashboard />;
  }

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    in_progress: 0,
    closed: 0,
    evidenceCount: 0,
  });
  const [recentCases, setRecentCases] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);

  // Create Case Quick Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newCaseData, setNewCaseData] = useState({
    title: "",
    description: "",
    category: "Cyber Incident",
    priority: "MEDIUM",
    location: "Online / Server Infrastructure",
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      try {
        const [caseStats, casesList, evidenceStats, logs] = await Promise.all([
          caseService.getCaseStats(),
          caseService.getCases({ limit: 5 }),
          evidenceService.getEvidenceStats(),
          auditService.getLogs({ limit: 6 }),
        ]);

        setStats({
          total: caseStats.total,
          open: caseStats.open,
          in_progress: caseStats.in_progress,
          closed: caseStats.closed,
          evidenceCount: evidenceStats.total,
        });

        setRecentCases(casesList.slice(0, 5));
        setRecentActivity(logs);
      } catch (err) {
        console.error("Dashboard data load error", err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  const handleCreateCase = async (e) => {
    e.preventDefault();
    if (!newCaseData.title.trim()) {
      toast.error("Case title is required");
      return;
    }
    setCreating(true);
    try {
      const created = await caseService.createCase(newCaseData, user);
      toast.success(`Case ${created.case_number} created successfully`);
      setCreateModalOpen(false);
      setNewCaseData({
        title: "",
        description: "",
        category: "Cyber Incident",
        priority: "MEDIUM",
        location: "Online / Server Infrastructure",
      });
      navigate(`/cases/${created.id}`);
    } catch (err) {
      toast.error(err.message || "Failed to create case");
    } finally {
      setCreating(false);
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

  const getStatusBadge = (status) => {
    switch (status) {
      case "CLOSED":
        return <span className="badge badge-closed">CLOSED</span>;
      case "IN_PROGRESS":
        return <span className="badge badge-progress">IN PROGRESS</span>;
      case "ON_HOLD":
        return <span className="badge badge-hold">ON HOLD</span>;
      default:
        return <span className="badge badge-open">OPEN</span>;
    }
  };

  return (
    <AppLayout>
      <div className="dashboard-view-container">
        {/* Welcome Section */}
        <section className="dashboard-banner">
          <div className="banner-left">
            <h1 className="banner-title">
              Investigation Terminal &bull; <span className="highlight-text">Live</span>
            </h1>
            <p className="banner-sub">
              Forensic custody active. All evidence uploads are fingerprinted with SHA-256 integrity checks.
            </p>
          </div>

          <div className="banner-quick-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => setCreateModalOpen(true)}
            >
              <PlusCircle size={16} />
              <span>Create New Case</span>
            </button>
            <Link to="/cases" className="btn-secondary">
              <FolderOpen size={16} />
              <span>View All Cases</span>
            </Link>
          </div>
        </section>

        {/* Metric Cards Grid */}
        <section className="metrics-grid">
          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">TOTAL CASES</span>
              <Briefcase size={18} className="metric-icon text-cyan" />
            </div>
            <div className="metric-number">{stats.total}</div>
            <div className="metric-sub">Registered Incidents</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">ACTIVE / INVESTIGATING</span>
              <Activity size={18} className="metric-icon text-emerald" />
            </div>
            <div className="metric-number">{stats.open + stats.in_progress}</div>
            <div className="metric-sub">{stats.open} Open &bull; {stats.in_progress} In Progress</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">CLOSED CASES</span>
              <CheckCircle size={18} className="metric-icon text-muted" />
            </div>
            <div className="metric-number">{stats.closed}</div>
            <div className="metric-sub">Resolved & Preserved</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">SECURED EVIDENCE</span>
              <FileCheck size={18} className="metric-icon text-cyan" />
            </div>
            <div className="metric-number">{stats.evidenceCount}</div>
            <div className="metric-sub">SHA-256 Verified Artifacts</div>
          </div>
        </section>

        {/* Dashboard 2-Column Split: Recent Cases & Audit History */}
        <div className="dashboard-grid-split">
          {/* Left Column: Recent Cases */}
          <section className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <FolderOpen size={18} className="text-cyan" />
                <h2>Active Investigation Cases</h2>
              </div>
              <Link to="/cases" className="panel-link">
                <span>All Cases</span>
                <ChevronRight size={14} />
              </Link>
            </div>

            <div className="panel-body">
              {recentCases.length === 0 ? (
                <div className="empty-panel-state">
                  <Briefcase size={36} className="empty-icon" />
                  <p>No investigation cases found.</p>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ marginTop: "12px" }}
                    onClick={() => setCreateModalOpen(true)}
                  >
                    <PlusCircle size={16} />
                    <span>Initialize First Case</span>
                  </button>
                </div>
              ) : (
                <div className="case-item-list">
                  {recentCases.map((c) => (
                    <Link key={c.id} to={`/cases/${c.id}`} className="case-list-item">
                      <div className="case-item-info">
                        <div className="case-item-top">
                          <span className="case-number-pill">{c.case_number}</span>
                          {getPriorityBadge(c.priority)}
                          {getStatusBadge(c.status)}
                        </div>
                        <h3 className="case-item-title">{c.title}</h3>
                        <div className="case-item-meta">
                          <span>{c.category}</span>
                          <span>&bull;</span>
                          <span>{c.location}</span>
                        </div>
                      </div>
                      <ChevronRight size={16} className="case-arrow-icon" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Right Column: Recent Audit Log */}
          <section className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <Activity size={18} className="text-emerald" />
                <h2>Tamper-Evident Activity Trail</h2>
              </div>
              <span className="badge badge-emerald">LIVE AUDIT</span>
            </div>

            <div className="panel-body">
              {recentActivity.length === 0 ? (
                <div className="empty-panel-state">
                  <Activity size={36} className="empty-icon" />
                  <p>No recent activity recorded.</p>
                </div>
              ) : (
                <div className="activity-timeline-feed">
                  {recentActivity.map((log) => (
                    <div key={log.id} className="activity-feed-item">
                      <div className="activity-feed-dot" />
                      <div className="activity-feed-content">
                        <div className="activity-feed-action">{log.action.replace(/_/g, " ")}</div>
                        <div className="activity-feed-desc">{log.description}</div>
                        <div className="activity-feed-time">
                          <Clock size={12} />
                          <span>{new Date(log.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          <span>&bull;</span>
                          <span>{log.user_email}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Quick Modal: Create Case */}
        {createModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Initialize Investigation Case</h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setCreateModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleCreateCase} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Case Title / Incident Name *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="e.g., Unauthorized Server Intrusions 2026"
                    value={newCaseData.title}
                    onChange={(e) => setNewCaseData({ ...newCaseData, title: e.target.value })}
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select
                      className="form-input"
                      value={newCaseData.category}
                      onChange={(e) => setNewCaseData({ ...newCaseData, category: e.target.value })}
                    >
                      <option value="Cyber Incident">Cyber Incident</option>
                      <option value="Data Breach">Data Breach</option>
                      <option value="Ransomware & Extortion">Ransomware & Extortion</option>
                      <option value="Digital Forensics">Digital Forensics</option>
                      <option value="Financial Fraud">Financial Fraud</option>
                      <option value="Internal Investigation">Internal Investigation</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Priority Level</label>
                    <select
                      className="form-input"
                      value={newCaseData.priority}
                      onChange={(e) => setNewCaseData({ ...newCaseData, priority: e.target.value })}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Location / Origin</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. AWS us-east-1 / Corporate HQ"
                    value={newCaseData.location}
                    onChange={(e) => setNewCaseData({ ...newCaseData, location: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Incident Synopsis & Initial Findings</label>
                  <textarea
                    rows={3}
                    className="form-input form-textarea"
                    placeholder="Provide overview of the digital crime event, impacted systems, or evidence sources..."
                    value={newCaseData.description}
                    onChange={(e) => setNewCaseData({ ...newCaseData, description: e.target.value })}
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setCreateModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={creating}
                  >
                    {creating ? "Initializing Case..." : "Create Case"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
