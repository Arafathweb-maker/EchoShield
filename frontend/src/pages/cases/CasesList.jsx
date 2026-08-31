import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import caseService from "../../services/caseService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate } from "../../utils/crypto";
import {
  Briefcase,
  Search,
  PlusCircle,
  Filter,
  ArrowUpDown,
  ChevronRight,
  Clock,
  MapPin,
  Tag,
  AlertTriangle,
  FolderOpen,
} from "lucide-react";

export default function CasesList() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");

  // Create Case Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "Cyber Incident",
    priority: "MEDIUM",
    status: "OPEN",
    location: "Online / Digital Space",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadCases();
  }, [statusFilter, priorityFilter, sortBy, sortOrder]);

  const loadCases = async () => {
    setLoading(true);
    try {
      const data = await caseService.getCases({
        search,
        status: statusFilter,
        priority: priorityFilter,
        sortBy,
        sortOrder,
      });
      setCases(data);
    } catch (err) {
      toast.error(err.message || "Failed to load cases");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadCases();
  };

  const handleCreateCase = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Case title is required");
      return;
    }
    setSubmitting(true);
    try {
      const created = await caseService.createCase(formData, user);
      toast.success(`Case ${created.case_number} created`);
      setModalOpen(false);
      setFormData({
        title: "",
        description: "",
        category: "Cyber Incident",
        priority: "MEDIUM",
        status: "OPEN",
        location: "Online / Digital Space",
      });
      navigate(`/cases/${created.id}`);
    } catch (err) {
      toast.error(err.message || "Failed to create case");
    } finally {
      setSubmitting(false);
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
      case "ARCHIVED":
        return <span className="badge badge-archived">ARCHIVED</span>;
      default:
        return <span className="badge badge-open">OPEN</span>;
    }
  };

  return (
    <AppLayout>
      <div className="cases-page-container">
        {/* Page Header */}
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Investigation Cases</h1>
            <p className="page-main-sub">
              Manage incident dossiers, digital evidence containers, and forensic records.
            </p>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => setModalOpen(true)}
          >
            <PlusCircle size={16} />
            <span>Open New Case</span>
          </button>
        </div>

        {/* Filter / Search Bar */}
        <div className="filter-toolbar-card">
          <form onSubmit={handleSearchSubmit} className="search-form-flex">
            <div className="input-with-icon search-input-wrap">
              <Search size={18} className="input-icon" />
              <input
                type="text"
                className="form-input"
                placeholder="Search case #, title, description, location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-secondary">
              Search
            </button>
          </form>

          <div className="filter-dropdowns-row">
            <div className="filter-select-group">
              <Filter size={14} className="text-muted" />
              <select
                className="form-select-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="CLOSED">Closed</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>

            <div className="filter-select-group">
              <Tag size={14} className="text-muted" />
              <select
                className="form-select-sm"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="ALL">All Priorities</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>

            <div className="filter-select-group">
              <ArrowUpDown size={14} className="text-muted" />
              <select
                className="form-select-sm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="created_at">Sort by Date</option>
                <option value="priority">Sort by Priority</option>
                <option value="status">Sort by Status</option>
              </select>
            </div>
          </div>
        </div>

        {/* Case List Content */}
        {loading ? (
          <div className="loading-state-card">
            <div className="auth-spinner" />
            <p>Loading investigation dossiers...</p>
          </div>
        ) : cases.length === 0 ? (
          <div className="empty-panel-state">
            <FolderOpen size={48} className="empty-icon" />
            <h3>No Investigation Cases Found</h3>
            <p>No records matched your search filters or the repository is currently empty.</p>
            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: "16px" }}
              onClick={() => setModalOpen(true)}
            >
              <PlusCircle size={16} />
              <span>Create New Case</span>
            </button>
          </div>
        ) : (
          <div className="cases-grid">
            {cases.map((c) => (
              <div key={c.id} className="case-card">
                <div className="case-card-top">
                  <span className="case-number-pill">{c.case_number}</span>
                  <div className="case-badges-group">
                    {getPriorityBadge(c.priority)}
                    {getStatusBadge(c.status)}
                  </div>
                </div>

                <h3 className="case-card-title">{c.title}</h3>
                <p className="case-card-desc">
                  {c.description ? c.description.slice(0, 140) + "..." : "No synopsis provided."}
                </p>

                <div className="case-card-meta-list">
                  <div className="meta-item">
                    <Tag size={13} />
                    <span>{c.category}</span>
                  </div>
                  <div className="meta-item">
                    <MapPin size={13} />
                    <span>{c.location}</span>
                  </div>
                  <div className="meta-item">
                    <Clock size={13} />
                    <span>{formatDate(c.created_at)}</span>
                  </div>
                </div>

                <div className="case-card-footer">
                  <span className="case-lead-label">Lead: {c.assigned_to || c.creator_email}</span>
                  <Link to={`/cases/${c.id}`} className="case-open-btn">
                    <span>Inspect</span>
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create Case Modal */}
        {modalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Open Investigation Case</h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleCreateCase} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Case Title / Subject *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="e.g. APT29 Spear-Phishing Campaign Breach"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select
                      className="form-input"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      <option value="Cyber Incident">Cyber Incident</option>
                      <option value="Data Breach">Data Breach</option>
                      <option value="Ransomware & Extortion">Ransomware & Extortion</option>
                      <option value="Digital Forensics">Digital Forensics</option>
                      <option value="Financial Fraud">Financial Fraud</option>
                      <option value="Insider Threat">Insider Threat</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select
                      className="form-input"
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Incident Location / System Affected</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Production Kubernetes Cluster, AWS eu-west-1"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Incident Description & Scope</label>
                  <textarea
                    rows={4}
                    className="form-input form-textarea"
                    placeholder="Describe known indicators of compromise (IOCs), victim impact, and affected assets..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? "Opening Case..." : "Register Case"}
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
