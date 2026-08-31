import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import caseService from "../../services/caseService";
import evidenceService from "../../services/evidenceService";
import timelineService from "../../services/timelineService";
import noteService from "../../services/noteService";
import analysisService from "../../services/analysisService";
import reportService from "../../services/reportService";
import auditService from "../../services/auditService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate, formatBytes, calculateFileHash } from "../../utils/crypto";
import {
  Briefcase,
  FolderOpen,
  FileCheck,
  Clock,
  FileText,
  Cpu,
  Download,
  Activity,
  PlusCircle,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Tag,
  MapPin,
  Calendar,
  User,
  Trash2,
  Edit3,
  ExternalLink,
  Lock,
  Eye,
  RefreshCw,
  Sparkles,
  UploadCloud,
  Copy,
  Check,
  Search,
  Grid,
  List,
  Hash,
  ShieldAlert,
  Layers,
  File,
  X,
} from "lucide-react";
import EvidenceArtifactViewer from "../../components/evidence/EvidenceArtifactViewer";

export default function CaseDetails() {
  const { caseId } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("overview"); // overview, evidence, timeline, notes, analysis, reports, activity
  const [loading, setLoading] = useState(true);
  const [caseData, setCaseData] = useState(null);

  // Sub-module states
  const [evidenceList, setEvidenceList] = useState([]);
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [notesList, setNotesList] = useState([]);
  const [analysisJobs, setAnalysisJobs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reportsList, setReportsList] = useState([]);

  // Evidence UI & Filter States
  const [evidenceViewMode, setEvidenceViewMode] = useState("cards"); // 'cards' | 'table'
  const [evidenceSearch, setEvidenceSearch] = useState("");
  const [evidenceCategoryFilter, setEvidenceCategoryFilter] = useState("ALL");
  const [copiedHashId, setCopiedHashId] = useState(null);

  // Modals
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [inspectEvidence, setInspectEvidence] = useState(null);
  const [reverifyFile, setReverifyFile] = useState(null);
  const [reverifying, setReverifying] = useState(false);
  const [reverifyResult, setReverifyResult] = useState(null);

  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [analysisModalOpen, setAnalysisModalOpen] = useState(false);
  const [editCaseModalOpen, setEditCaseModalOpen] = useState(false);

  // Multi-File Upload Queue & Meta
  const [uploadFilesQueue, setUploadFilesQueue] = useState([]);
  const [uploadCategory, setUploadCategory] = useState("Digital Document");
  const [uploadSource, setUploadSource] = useState("Direct Acquisition / Triage");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadNotes, setUploadNotes] = useState("");
  const [uploadDragActive, setUploadDragActive] = useState(false);
  const [batchUploading, setBatchUploading] = useState(false);

  const [timelineForm, setTimelineForm] = useState({ title: "", description: "", eventType: "INVESTIGATION_UPDATE" });
  const [noteForm, setNoteForm] = useState({ title: "", content: "", isConfidential: false });
  const [analysisForm, setAnalysisForm] = useState({ evidenceId: "", analysisType: "DOCUMENT_SUMMARIZATION" });
  const [analyzing, setAnalyzing] = useState(false);
  const [editFormData, setEditFormData] = useState({});

  useEffect(() => {
    loadCaseAllData();
  }, [caseId]);

  const loadCaseAllData = async () => {
    setLoading(true);
    try {
      const c = await caseService.getCaseById(caseId);
      if (!c) {
        toast.error("Investigation case not found");
        navigate("/cases");
        return;
      }
      setCaseData(c);
      setEditFormData({
        title: c.title,
        description: c.description,
        category: c.category,
        priority: c.priority,
        status: c.status,
        location: c.location,
      });

      const [evidence, events, notes, analysis, logs, reports] = await Promise.all([
        evidenceService.getEvidenceByCase(c.id),
        timelineService.getEventsByCase(c.id),
        noteService.getNotesByCase(c.id),
        analysisService.getAnalysisByCase(c.id),
        auditService.getLogs({ caseId: c.id }),
        reportService.getReportsByCase(c.id),
      ]);

      setEvidenceList(evidence);
      setTimelineEvents(events);
      setNotesList(notes);
      setAnalysisJobs(analysis);
      setAuditLogs(logs);
      setReportsList(reports);
    } catch (err) {
      toast.error(err.message || "Failed to load case dossier");
    } finally {
      setLoading(false);
    }
  };

  // Copy Hash Helper
  const copyHash = (hash, id) => {
    navigator.clipboard.writeText(hash);
    setCopiedHashId(id);
    toast.success("SHA-256 hash copied to clipboard");
    setTimeout(() => setCopiedHashId(null), 2000);
  };

  // Multi-File Upload Queue Handler (Computes real SHA-256 in real-time)
  const handleQueueFiles = async (filesList) => {
    const files = Array.from(filesList || []);
    if (files.length === 0) return;

    const newQueueItems = files.map((file) => {
      const isImage = file.type?.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(file.name);
      return {
        id: "queue_" + Math.random().toString(36).substring(2, 9),
        file,
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        previewUrl: isImage ? URL.createObjectURL(file) : null,
        category: isImage && uploadCategory === "Digital Document" ? "Media Evidence" : uploadCategory,
        source: uploadSource,
        description: uploadDesc,
        hash: null,
        calculating: true,
      };
    });

    setUploadFilesQueue((prev) => [...prev, ...newQueueItems]);

    // Compute genuine Web Crypto SHA-256 for each file asynchronously
    for (const item of newQueueItems) {
      try {
        const computedHash = await calculateFileHash(item.file);
        setUploadFilesQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, hash: computedHash, calculating: false } : q))
        );
      } catch (err) {
        console.error("SHA-256 calculation error:", err);
        setUploadFilesQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, calculating: false } : q))
        );
      }
    }
  };

  const handleRemoveQueueItem = (id) => {
    setUploadFilesQueue((prev) => prev.filter((q) => q.id !== id));
  };

  // Multi-File Upload Submit Handler
  const handleBatchUploadEvidence = async (e) => {
    e.preventDefault();
    if (uploadFilesQueue.length === 0) {
      toast.error("Please select at least one evidence file to secure.");
      return;
    }

    setBatchUploading(true);
    let successCount = 0;
    try {
      for (const item of uploadFilesQueue) {
        const record = await evidenceService.uploadEvidence({
          caseId: caseData.id,
          file: item.file,
          description: item.description || uploadDesc || "Secured forensic artifact",
          category: item.category || uploadCategory || "Digital Document",
          source: item.source || uploadSource || "Direct Acquisition",
          user,
        });

        // Add chronological milestone
        await timelineService.addEvent({
          caseId: caseData.id,
          title: `Evidence Secured: ${item.file.name}`,
          description: `Cryptographic SHA-256: ${record.hash.substring(0, 24)}... (Category: ${item.category || uploadCategory})`,
          eventType: "EVIDENCE_UPLOAD",
          user,
        });

        successCount++;
      }

      toast.success(`Successfully secured ${successCount} evidence artifact${successCount > 1 ? "s" : ""} in vault.`);
      setUploadModalOpen(false);
      setUploadFilesQueue([]);
      setUploadDesc("");
      setUploadNotes("");
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "Failed during evidence upload");
    } finally {
      setBatchUploading(false);
    }
  };

  // Delete Evidence Handler
  const handleDeleteEvidence = async (evidenceId, fileName) => {
    if (!window.confirm(`Are you sure you want to remove artifact "${fileName}" from this case?`)) {
      return;
    }
    try {
      await evidenceService.deleteEvidence(evidenceId, user);
      toast.success(`Evidence artifact "${fileName}" removed.`);
      if (inspectEvidence?.id === evidenceId) {
        setInspectEvidence(null);
      }
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "Failed to remove evidence artifact");
    }
  };

  // Timeline Add Handler
  const handleAddTimeline = async (e) => {
    e.preventDefault();
    if (!timelineForm.title.trim()) return;
    try {
      await timelineService.addEvent({
        caseId: caseData.id,
        title: timelineForm.title,
        description: timelineForm.description,
        eventType: timelineForm.eventType,
        user,
      });
      toast.success("Timeline entry logged");
      setTimelineModalOpen(false);
      setTimelineForm({ title: "", description: "", eventType: "INVESTIGATION_UPDATE" });
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "Failed to add timeline event");
    }
  };

  // Note Add Handler
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteForm.content.trim()) return;
    try {
      await noteService.addNote({
        caseId: caseData.id,
        title: noteForm.title || "Investigator Observation",
        content: noteForm.content,
        isConfidential: noteForm.isConfidential,
        user,
      });
      toast.success("Note saved to case dossier");
      setNoteModalOpen(false);
      setNoteForm({ title: "", content: "", isConfidential: false });
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "Failed to add note");
    }
  };

  // Live Re-Verification Handler inside Modal
  const handleLiveReverify = async (e) => {
    e.preventDefault();
    if (!reverifyFile || !inspectEvidence) {
      toast.error("Please select a local copy of the file to verify.");
      return;
    }

    setReverifying(true);
    try {
      const result = await evidenceService.verifyIntegrity(inspectEvidence.id, reverifyFile, user);
      setReverifyResult(result);

      if (result.verified) {
        toast.success("Integrity Check Passed: Bit-for-bit SHA-256 match confirmed!");
      } else {
        toast.error("Integrity Check Failed: Hash mismatch! Possible artifact modification detected.");
      }

      setInspectEvidence((prev) => ({
        ...prev,
        integrity_status: result.verified ? "VERIFIED" : "WARNING",
        last_verified_at: result.timestamp,
      }));
      loadCaseAllData();
    } catch (err) {
      toast.error("Re-verification failed: " + err.message);
    } finally {
      setReverifying(false);
    }
  };

  const handleVerifyStoredVault = async () => {
    if (!inspectEvidence) return;
    setReverifying(true);
    try {
      const result = await evidenceService.verifyIntegrity(inspectEvidence.id, null, user);
      setReverifyResult(result);

      if (result.verified) {
        toast.success("Integrity Verified: Vault stored artifact matches registered SHA-256 master hash!");
      } else {
        toast.error("Integrity Check Failed: Hash mismatch detected in vault storage!");
      }

      setInspectEvidence((prev) => ({
        ...prev,
        integrity_status: result.verified ? "VERIFIED" : "WARNING",
        last_verified_at: result.timestamp,
      }));
      loadCaseAllData();
    } catch (err) {
      toast.error("Vault verification failed: " + err.message);
    } finally {
      setReverifying(false);
    }
  };

  // AI Analysis Run Handler
  const handleRunAnalysis = async (e) => {
    e.preventDefault();
    const targetEvidence = evidenceList.find((ev) => ev.id === analysisForm.evidenceId);
    if (!targetEvidence) {
      toast.error("Please select an evidence artifact to analyze");
      return;
    }
    setAnalyzing(true);
    try {
      await analysisService.startAnalysis({
        evidenceId: targetEvidence.id,
        caseId: caseData.id,
        evidenceFileName: targetEvidence.file_name,
        analysisType: analysisForm.analysisType,
        user,
      });
      toast.success("AI analysis completed. Advisory results indexed.");
      setAnalysisModalOpen(false);
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "AI Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  // Generate Report Handler
  const handleGenerateReport = async () => {
    try {
      const rep = await reportService.generateCaseReport(caseData.id, user);
      toast.success(`Dossier Report #${rep.id.slice(-6)} generated`);
      loadCaseAllData();
      setActiveTab("reports");
    } catch (err) {
      toast.error(err.message || "Failed to generate report");
    }
  };

  // Update Case Handler
  const handleUpdateCase = async (e) => {
    e.preventDefault();
    try {
      await caseService.updateCase(caseData.id, editFormData, user);
      toast.success("Case updated successfully");
      setEditCaseModalOpen(false);
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "Update failed");
    }
  };

  // Close / Reopen Case
  const handleToggleStatus = async (newStatus) => {
    try {
      await caseService.updateCase(caseData.id, { status: newStatus }, user);
      toast.success(`Case status set to ${newStatus}`);
      loadCaseAllData();
    } catch (err) {
      toast.error(err.message || "Status change failed");
    }
  };

  if (loading || !caseData) {
    return (
      <AppLayout>
        <div className="loading-state-card">
          <div className="auth-spinner" />
          <p>Decrypting & loading case dossier...</p>
        </div>
      </AppLayout>
    );
  }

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
      <div className="case-details-container">
        {/* Top Header Card */}
        <div className="case-header-card">
          <div className="case-header-top-row">
            <div className="case-title-left">
              <div className="case-id-badges">
                <span className="case-number-pill-large">{caseData.case_number}</span>
                {getPriorityBadge(caseData.priority)}
                {getStatusBadge(caseData.status)}
              </div>
              <h1 className="case-dossier-title">{caseData.title}</h1>
            </div>

            <div className="case-header-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditCaseModalOpen(true)}
              >
                <Edit3 size={15} />
                <span>Edit Case</span>
              </button>

              {caseData.status !== "CLOSED" ? (
                <button
                  type="button"
                  className="btn-danger-outline"
                  onClick={() => handleToggleStatus("CLOSED")}
                >
                  <Lock size={15} />
                  <span>Close Case</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleToggleStatus("OPEN")}
                >
                  <RefreshCw size={15} />
                  <span>Reopen Case</span>
                </button>
              )}

              <button
                type="button"
                className="btn-primary"
                onClick={handleGenerateReport}
              >
                <Download size={15} />
                <span>Generate Dossier</span>
              </button>
            </div>
          </div>

          <div className="case-header-meta-strip">
            <div className="meta-strip-item">
              <Tag size={14} />
              <span>Category: <strong>{caseData.category}</strong></span>
            </div>
            <div className="meta-strip-item">
              <MapPin size={14} />
              <span>System: <strong>{caseData.location}</strong></span>
            </div>
            <div className="meta-strip-item">
              <Calendar size={14} />
              <span>Opened: <strong>{formatDate(caseData.created_at)}</strong></span>
            </div>
            <div className="meta-strip-item">
              <User size={14} />
              <span>Lead: <strong>{caseData.assigned_to || caseData.creator_email}</strong></span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="case-nav-tabs">
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "overview" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              <Briefcase size={16} />
              <span>Overview</span>
            </button>
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "evidence" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("evidence")}
            >
              <FileCheck size={16} />
              <span>Evidence ({evidenceList.length})</span>
            </button>
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "timeline" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("timeline")}
            >
              <Clock size={16} />
              <span>Timeline ({timelineEvents.length})</span>
            </button>
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "notes" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("notes")}
            >
              <FileText size={16} />
              <span>Notes ({notesList.length})</span>
            </button>
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "analysis" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("analysis")}
            >
              <Cpu size={16} />
              <span>AI Analysis ({analysisJobs.length})</span>
            </button>
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "reports" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("reports")}
            >
              <Download size={16} />
              <span>Reports ({reportsList.length})</span>
            </button>
            <button
              type="button"
              className={`case-tab-btn ${activeTab === "activity" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("activity")}
            >
              <Activity size={16} />
              <span>Chain of Custody ({auditLogs.length})</span>
            </button>
          </div>
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="tab-pane-grid">
            <div className="pane-card-full">
              <h3 className="pane-section-title">Incident Synopsis</h3>
              <p className="pane-body-text">
                {caseData.description || "No detailed synopsis has been recorded for this case."}
              </p>
            </div>

            <div className="metrics-grid" style={{ gridColumn: "1 / -1" }}>
              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-label">SECURED ARTIFACTS</span>
                  <FileCheck size={16} className="text-cyan" />
                </div>
                <div className="metric-number">{evidenceList.length}</div>
                <div className="metric-sub">SHA-256 Verified Evidence</div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-label">TIMELINE MILESTONES</span>
                  <Clock size={16} className="text-emerald" />
                </div>
                <div className="metric-number">{timelineEvents.length}</div>
                <div className="metric-sub">Logged Incident Events</div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-label">AI ADVISORY RUNS</span>
                  <Cpu size={16} className="text-cyan" />
                </div>
                <div className="metric-number">{analysisJobs.length}</div>
                <div className="metric-sub">Analyzed Evidence Jobs</div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-label">CUSTODY EVENTS</span>
                  <Activity size={16} className="text-amber" />
                </div>
                <div className="metric-number">{auditLogs.length}</div>
                <div className="metric-sub">Immutable Audit Records</div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EVIDENCE MANAGEMENT */}
        {activeTab === "evidence" && (
          <div className="tab-pane-container">
            {/* Evidence Header Toolbar */}
            <div className="pane-toolbar">
              <div>
                <h2 className="pane-heading">Secured Digital Evidence Vault</h2>
                <p className="pane-sub">
                  Cryptographic SHA-256 hashing guarantees bit-for-bit forensic preservation and legal chain of custody.
                </p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setUploadFilesQueue([]);
                  setUploadModalOpen(true);
                }}
              >
                <UploadCloud size={16} />
                <span>Upload Evidence Artifact</span>
              </button>
            </div>

            {/* Evidence Quick Stats */}
            <div className="evidence-stats-strip">
              <div className="evidence-stat-box">
                <div className="evidence-stat-icon">
                  <FileCheck size={20} />
                </div>
                <div>
                  <div className="evidence-stat-num">{evidenceList.length}</div>
                  <div className="evidence-stat-label">Secured Artifacts</div>
                </div>
              </div>

              <div className="evidence-stat-box">
                <div className="evidence-stat-icon" style={{ color: "var(--accent-emerald)", background: "rgba(16, 185, 129, 0.1)", borderColor: "rgba(16, 185, 129, 0.3)" }}>
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <div className="evidence-stat-num">{evidenceList.filter((e) => e.integrity_status === "VERIFIED").length}</div>
                  <div className="evidence-stat-label">SHA-256 Verified</div>
                </div>
              </div>

              <div className="evidence-stat-box">
                <div className="evidence-stat-icon" style={{ color: "var(--accent-cyan)", background: "rgba(0, 242, 254, 0.1)", borderColor: "rgba(0, 242, 254, 0.3)" }}>
                  <Layers size={20} />
                </div>
                <div>
                  <div className="evidence-stat-num">
                    {formatBytes(evidenceList.reduce((acc, curr) => acc + (curr.file_size || 0), 0))}
                  </div>
                  <div className="evidence-stat-label">Vault Storage Used</div>
                </div>
              </div>

              <div className="evidence-stat-box">
                <div className="evidence-stat-icon" style={{ color: "var(--accent-amber)", background: "rgba(245, 158, 11, 0.1)", borderColor: "rgba(245, 158, 11, 0.3)" }}>
                  <Activity size={20} />
                </div>
                <div>
                  <div className="evidence-stat-num">{auditLogs.filter((l) => l.evidence_id || l.action.includes("EVIDENCE")).length}</div>
                  <div className="evidence-stat-label">Custody Audit Logs</div>
                </div>
              </div>
            </div>

            {/* Security & Evidence Integrity Banner */}
            <div className="ai-notice-box" style={{ background: "rgba(0, 242, 254, 0.05)", border: "1px solid rgba(0, 242, 254, 0.25)" }}>
              <Lock size={18} className="text-cyan" style={{ flexShrink: 0 }} />
              <div>
                <strong>Immutable Forensic Integrity:</strong> Digital artifacts in this case dossier are fingerprinted with SHA-256 upon intake. Any bit-level modification or tampering invalidates the evidence verification status.
              </div>
            </div>

            {/* Filter & View Mode Toolbar */}
            <div className="filter-toolbar-card" style={{ margin: 0 }}>
              <div className="input-with-icon search-input-wrap">
                <Search size={18} className="input-icon" />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search artifacts by file name, source, or SHA-256 hash..."
                  value={evidenceSearch}
                  onChange={(e) => setEvidenceSearch(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <select
                  className="form-select-sm"
                  value={evidenceCategoryFilter}
                  onChange={(e) => setEvidenceCategoryFilter(e.target.value)}
                >
                  <option value="ALL">All Categories</option>
                  <option value="Digital Document">Digital Document</option>
                  <option value="System Log / Pcap">System Log / PCAP</option>
                  <option value="Memory Dump">Memory Dump</option>
                  <option value="Media Evidence">Media Evidence</option>
                  <option value="Email / Communication">Email / Phishing</option>
                  <option value="Malicious Code / Binary">Malicious Code / Binary</option>
                  <option value="Other">Other</option>
                </select>

                <div className="evidence-view-toggle">
                  <button
                    type="button"
                    className={`evidence-toggle-btn ${evidenceViewMode === "cards" ? "active" : ""}`}
                    onClick={() => setEvidenceViewMode("cards")}
                    title="Grid Card View"
                  >
                    <Grid size={16} />
                  </button>
                  <button
                    type="button"
                    className={`evidence-toggle-btn ${evidenceViewMode === "table" ? "active" : ""}`}
                    onClick={() => setEvidenceViewMode("table")}
                    title="Audit Table View"
                  >
                    <List size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* Evidence Listing */}
            {evidenceList.length === 0 ? (
              <div className="empty-panel-state">
                <FileCheck size={48} className="empty-icon" />
                <h3>No Evidence Artifacts Uploaded</h3>
                <p>Upload digital artifacts (logs, packet captures, memory dumps, screenshots) to compute cryptographic fingerprints.</p>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ marginTop: "16px" }}
                  onClick={() => {
                    setUploadFilesQueue([]);
                    setUploadModalOpen(true);
                  }}
                >
                  <UploadCloud size={16} />
                  <span>Upload First Evidence Artifact</span>
                </button>
              </div>
            ) : filteredEvidence.length === 0 ? (
              <div className="empty-panel-state">
                <Search size={42} className="empty-icon" />
                <h3>No Evidence Matches Search</h3>
                <p>Try clearing your search query or selecting a different category filter.</p>
              </div>
            ) : evidenceViewMode === "cards" ? (
              /* CARD VIEW */
              <div className="evidence-grid">
                {filteredEvidence.map((ev) => (
                  <div key={ev.id} className="evidence-card">
                    <div className="evidence-card-header">
                      <span className="evidence-category-pill">{ev.category || "Digital Artifact"}</span>
                      <span className="badge badge-emerald">
                        <CheckCircle2 size={12} />
                        <span>{ev.integrity_status || "VERIFIED"}</span>
                      </span>
                    </div>

                    <h4 className="evidence-filename">{ev.file_name}</h4>
                    <p className="evidence-desc">{ev.description || "No description recorded."}</p>

                    {/* Direct Visual Artifact Preview */}
                    <EvidenceArtifactViewer evidence={ev} compact={true} />

                    {ev.source && (
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px" }}>
                        <MapPin size={12} className="text-cyan" />
                        <span>Source: <strong>{ev.source}</strong></span>
                      </div>
                    )}

                    <div className="evidence-hash-box">
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
                        <span className="hash-label">SHA-256 FINGERPRINT:</span>
                        <button
                          type="button"
                          className="file-remove-btn"
                          style={{ padding: "2px 4px", fontSize: "0.7rem" }}
                          onClick={() => copyHash(ev.hash, ev.id)}
                          title="Copy SHA-256"
                        >
                          {copiedHashId === ev.id ? <Check size={12} className="text-emerald" /> : <Copy size={12} />}
                        </button>
                      </div>
                      <code className="hash-code">{ev.hash}</code>
                    </div>

                    <div className="evidence-meta-row">
                      <span>{formatBytes(ev.file_size)}</span>
                      <span>&bull;</span>
                      <span>{formatDate(ev.created_at)}</span>
                    </div>

                    <div className="evidence-card-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, padding: "8px 12px", fontSize: "0.8rem" }}
                        onClick={() => {
                          setInspectEvidence(ev);
                          setReverifyFile(null);
                          setReverifyResult(null);
                          evidenceService.logEvidenceViewed(ev.id, user);
                        }}
                      >
                        <Eye size={14} />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: "8px 12px", fontSize: "0.8rem" }}
                        onClick={() => {
                          setAnalysisForm({ evidenceId: ev.id, analysisType: "DOCUMENT_SUMMARIZATION" });
                          setAnalysisModalOpen(true);
                        }}
                        title="Run AI Advisory Analysis"
                      >
                        <Sparkles size={14} />
                        <span>Analyze</span>
                      </button>

                      <button
                        type="button"
                        className="btn-danger-outline"
                        style={{ padding: "8px" }}
                        onClick={() => handleDeleteEvidence(ev.id, ev.file_name)}
                        title="Remove Artifact"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* TABULAR AUDIT VIEW */
              <div className="panel-card" style={{ padding: 0 }}>
                <div className="audit-table-wrapper">
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Artifact Name</th>
                        <th>Category</th>
                        <th>Size</th>
                        <th>SHA-256 Master Checksum</th>
                        <th>Source Origin</th>
                        <th>Acquired On</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvidence.map((ev) => (
                        <tr key={ev.id}>
                          <td>
                            <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{ev.file_name}</div>
                            <div style={{ fontSize: "0.725rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                              {ev.id.substring(0, 13)}...
                            </div>
                          </td>
                          <td>
                            <span className="evidence-category-pill">{ev.category || "Digital Artifact"}</span>
                          </td>
                          <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}>{formatBytes(ev.file_size)}</td>
                          <td>
                            <span
                              className="hash-pill-clickable"
                              onClick={() => copyHash(ev.hash, ev.id)}
                              title="Click to copy full SHA-256"
                            >
                              <Hash size={12} />
                              <span>{ev.hash.substring(0, 16)}...</span>
                              {copiedHashId === ev.id ? <Check size={12} className="text-emerald" /> : <Copy size={12} />}
                            </span>
                          </td>
                          <td style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{ev.source || "Intake"}</td>
                          <td className="audit-time-cell">{formatDate(ev.created_at)}</td>
                          <td>
                            <span className="badge badge-emerald">
                              <CheckCircle2 size={11} />
                              <span>{ev.integrity_status || "VERIFIED"}</span>
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <div style={{ display: "inline-flex", gap: "6px" }}>
                              <button
                                type="button"
                                className="btn-secondary"
                                style={{ padding: "5px 10px", fontSize: "0.75rem" }}
                                onClick={() => {
                                  setInspectEvidence(ev);
                                  setReverifyFile(null);
                                  setReverifyResult(null);
                                }}
                              >
                                <Eye size={13} />
                                <span>Details</span>
                              </button>

                              <button
                                type="button"
                                className="btn-danger-outline"
                                style={{ padding: "5px 8px" }}
                                onClick={() => handleDeleteEvidence(ev.id, ev.file_name)}
                                title="Remove Artifact"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TIMELINE */}
        {activeTab === "timeline" && (
          <div className="tab-pane-container">
            <div className="pane-toolbar">
              <div>
                <h2 className="pane-heading">Investigation Chronology</h2>
                <p className="pane-sub">Sequential event progression of the incident.</p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => setTimelineModalOpen(true)}
              >
                <PlusCircle size={16} />
                <span>Log Timeline Event</span>
              </button>
            </div>

            {timelineEvents.length === 0 ? (
              <div className="empty-panel-state">
                <Clock size={48} className="empty-icon" />
                <h3>No Timeline Events Recorded</h3>
                <p>Log chronological milestones, intruder actions, and containment steps.</p>
              </div>
            ) : (
              <div className="timeline-container">
                {timelineEvents.map((evt) => (
                  <div key={evt.id} className="timeline-item">
                    <div className="timeline-node" />
                    <div className="timeline-card">
                      <div className="timeline-header">
                        <span className="timeline-type-pill">{evt.event_type.replace(/_/g, " ")}</span>
                        <span className="timeline-time">{formatDate(evt.event_time)}</span>
                      </div>
                      <h4 className="timeline-title">{evt.title}</h4>
                      <p className="timeline-desc">{evt.description}</p>
                      <div className="timeline-author">Logged by: {evt.creator_email}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: NOTES */}
        {activeTab === "notes" && (
          <div className="tab-pane-container">
            <div className="pane-toolbar">
              <div>
                <h2 className="pane-heading">Investigator Notes & Observations</h2>
                <p className="pane-sub">Working theories, interview summaries, and forensics notes.</p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => setNoteModalOpen(true)}
              >
                <PlusCircle size={16} />
                <span>Add Case Note</span>
              </button>
            </div>

            {notesList.length === 0 ? (
              <div className="empty-panel-state">
                <FileText size={48} className="empty-icon" />
                <h3>No Investigator Notes</h3>
                <p>Add case observations, forensic hypothesis, and analysis findings.</p>
              </div>
            ) : (
              <div className="notes-grid">
                {notesList.map((n) => (
                  <div key={n.id} className={`note-card ${n.is_confidential ? "note-card-confidential" : ""}`}>
                    <div className="note-card-header">
                      <h4 className="note-card-title">{n.title}</h4>
                      {n.is_confidential && (
                        <span className="badge badge-critical">
                          <Lock size={12} />
                          <span>CONFIDENTIAL</span>
                        </span>
                      )}
                    </div>
                    <p className="note-card-content">{n.content}</p>
                    <div className="note-card-footer">
                      <span>Author: {n.author_name}</span>
                      <span>{formatDate(n.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: AI ANALYSIS */}
        {activeTab === "analysis" && (
          <div className="tab-pane-container">
            <div className="pane-toolbar">
              <div>
                <h2 className="pane-heading">AI Forensics & Advisory Pipeline</h2>
                <p className="pane-sub">
                  AI-assisted artifact summarization, suspicious pattern detection, and entity extraction.
                </p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => setAnalysisModalOpen(true)}
                disabled={evidenceList.length === 0}
              >
                <Sparkles size={16} />
                <span>Run AI Analysis</span>
              </button>
            </div>

            {analysisJobs.length === 0 ? (
              <div className="empty-panel-state">
                <Cpu size={48} className="empty-icon" />
                <h3>No AI Analysis Jobs Executed</h3>
                <p>Run text extraction, entity recognition, or anomaly detection on uploaded evidence.</p>
              </div>
            ) : (
              <div className="analysis-jobs-list">
                {analysisJobs.map((job) => (
                  <div key={job.id} className="analysis-job-card">
                    <div className="job-header">
                      <div>
                        <span className="job-type-pill">{job.analysis_type.replace(/_/g, " ")}</span>
                        <h4 className="job-evidence-name">Target: {job.evidence_file_name}</h4>
                      </div>
                      <span className="badge badge-emerald">{job.status}</span>
                    </div>

                    <div className="job-summary-box">
                      <div className="job-box-label">Executive AI Summary:</div>
                      <p>{job.result?.summary}</p>
                    </div>

                    {job.result?.entities && job.result.entities.length > 0 && (
                      <div className="job-entities-row">
                        <span className="entities-label">Detected Entities:</span>
                        <div className="entities-tags">
                          {job.result.entities.map((ent, idx) => (
                            <span key={idx} className="entity-tag">{ent}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="job-disclaimer-banner">
                      <AlertTriangle size={14} className="text-amber" />
                      <span>{job.result?.ai_disclaimer}</span>
                    </div>

                    <div className="job-meta-footer">
                      <span>Model: {job.model}</span>
                      <span>Confidence: {Math.round((job.confidence || 0.9) * 100)}%</span>
                      <span>Executed: {formatDate(job.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: REPORTS */}
        {activeTab === "reports" && (
          <div className="tab-pane-container">
            <div className="pane-toolbar">
              <div>
                <h2 className="pane-heading">Investigation Dossier Reports</h2>
                <p className="pane-sub">Exportable case summaries and cryptographic evidence logs.</p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={handleGenerateReport}
              >
                <Download size={16} />
                <span>Generate Dossier Report</span>
              </button>
            </div>

            {reportsList.length === 0 ? (
              <div className="empty-panel-state">
                <Download size={48} className="empty-icon" />
                <h3>No Investigation Reports Generated</h3>
                <p>Click "Generate Dossier Report" to compile all evidence, hashes, timeline, and notes into an exportable document.</p>
              </div>
            ) : (
              <div className="reports-grid">
                {reportsList.map((rep) => (
                  <div key={rep.id} className="report-card">
                    <div className="report-card-header">
                      <span className="case-number-pill">{rep.case_number}</span>
                      <span className="report-date">{formatDate(rep.generated_at)}</span>
                    </div>
                    <h4 className="report-title">{rep.case_title}</h4>
                    <p className="report-sub">Generated by {rep.generated_by}</p>
                    <div className="report-stats-pill">
                      <span>{rep.data?.evidence?.length || 0} Evidence Files</span>
                      <span>&bull;</span>
                      <span>{rep.data?.timeline?.length || 0} Events</span>
                    </div>
                    <button
                      type="button"
                      className="btn-primary btn-full"
                      style={{ marginTop: "14px" }}
                      onClick={() => reportService.downloadReportJSON(rep)}
                    >
                      <Download size={15} />
                      <span>Download JSON Dossier</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 7: CHAIN OF CUSTODY (AUDIT LOG) */}
        {activeTab === "activity" && (
          <div className="tab-pane-container">
            <div className="pane-toolbar">
              <div>
                <h2 className="pane-heading">Immutable Case Audit Trail</h2>
                <p className="pane-sub">Forensic activity log recording every access, upload, and modification.</p>
              </div>
            </div>

            <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Description</th>
                    <th>Operator</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="audit-time-cell">{formatDate(log.created_at)}</td>
                      <td>
                        <span className="audit-action-pill">{log.action}</span>
                      </td>
                      <td className="audit-desc-cell">{log.description}</td>
                      <td className="audit-user-cell">{log.user_email}</td>
                      <td>
                        <span className="badge badge-user">{log.user_role}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MODAL 1: MULTI-FILE EVIDENCE UPLOAD */}
        {uploadModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: "680px", width: "100%", maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <UploadCloud size={20} className="text-cyan" />
                  <h3>Secure Evidence Upload</h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setUploadModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleBatchUploadEvidence} className="modal-form-wrapper" style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" }}>
                <div className="modal-body" style={{ flex: "1 1 auto", overflowY: "auto", minHeight: 0, padding: "20px 24px" }}>
                  {/* Drag & Drop File Selector */}
                  <div className="form-group">
                    <label className="form-label">Evidence Files (Multiple Files Supported) *</label>

                    <div
                      className={`file-drop-zone ${uploadDragActive ? "drag-active" : ""}`}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        setUploadDragActive(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        setUploadDragActive(false);
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        setUploadDragActive(false);
                        if (e.dataTransfer.files) {
                          handleQueueFiles(e.dataTransfer.files);
                        }
                      }}
                      onClick={() => document.getElementById("case-evidence-file-input").click()}
                    >
                      <UploadCloud size={36} className="text-cyan" />
                      <p>
                        Drag & drop digital artifacts here, or <strong>browse local disk</strong>
                      </p>
                      <small>All files will receive a cryptographic SHA-256 fingerprint upon selection.</small>
                      <input
                        id="case-evidence-file-input"
                        type="file"
                        multiple
                        style={{ display: "none" }}
                        onChange={(e) => {
                          handleQueueFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </div>
                  </div>

                  {/* Selected Files Queue Preview with Live SHA-256 */}
                  {uploadFilesQueue.length > 0 && (
                    <div className="form-group">
                      <label className="form-label">Selected Artifacts Queue ({uploadFilesQueue.length})</label>
                      <div className="file-items-list" style={{ maxHeight: "200px", overflowY: "auto" }}>
                        {uploadFilesQueue.map((item) => (
                          <div key={item.id} className="file-item-pill">
                            <div className="file-item-left" style={{ flex: 1, minWidth: 0 }}>
                              {item.previewUrl ? (
                                <img
                                  src={item.previewUrl}
                                  alt={item.name}
                                  style={{
                                    width: "42px",
                                    height: "42px",
                                    objectFit: "cover",
                                    borderRadius: "var(--radius-sm)",
                                    border: "1px solid var(--border-medium)",
                                    flexShrink: 0,
                                  }}
                                />
                              ) : (
                                <File size={18} className="text-cyan" style={{ flexShrink: 0 }} />
                              )}
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div className="file-item-name">{item.name}</div>
                                <div style={{ fontSize: "0.725rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                                  {formatBytes(item.size)} &bull;{" "}
                                  {item.calculating ? (
                                    <span className="text-amber">Calculating SHA-256...</span>
                                  ) : (
                                    <span className="text-cyan">SHA-256: {item.hash?.substring(0, 16)}...</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              className="file-remove-btn"
                              onClick={() => handleRemoveQueueItem(item.id)}
                              title="Remove from queue"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Evidence Metadata Fields */}
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label">Evidence Category</label>
                      <select
                        className="form-input"
                        value={uploadCategory}
                        onChange={(e) => {
                          setUploadCategory(e.target.value);
                          setUploadFilesQueue((prev) => prev.map((item) => ({ ...item, category: e.target.value })));
                        }}
                      >
                        <option value="Digital Document">Digital Document / PDF</option>
                        <option value="System Log / Pcap">System Log / Packet Capture</option>
                        <option value="Memory Dump">Memory Dump / Binary Image</option>
                        <option value="Media Evidence">Media Evidence (Image / Video)</option>
                        <option value="Email / Communication">Email / Phishing Sample</option>
                        <option value="Malicious Code / Binary">Malicious Code / Binary</option>
                        <option value="Other">Other Digital Artifact</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Source / Acquisition Origin</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g., DC-01 Server /var/log or Workstation RAM"
                        value={uploadSource}
                        onChange={(e) => {
                          setUploadSource(e.target.value);
                          setUploadFilesQueue((prev) => prev.map((item) => ({ ...item, source: e.target.value })));
                        }}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Artifact Description & Custody Context</label>
                    <textarea
                      rows={2}
                      className="form-input form-textarea"
                      placeholder="Acquisition method, imaging tool, forensic context..."
                      value={uploadDesc}
                      onChange={(e) => {
                        setUploadDesc(e.target.value);
                        setUploadFilesQueue((prev) => prev.map((item) => ({ ...item, description: e.target.value })));
                      }}
                    />
                  </div>
                </div>

                <div className="modal-actions" style={{ flexShrink: 0, position: "sticky", bottom: 0, zIndex: 50, background: "var(--bg-card-secondary)", borderTop: "1px solid var(--border-medium)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "12px", width: "100%" }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setUploadModalOpen(false);
                      setUploadFilesQueue([]);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={batchUploading || uploadFilesQueue.length === 0}
                  >
                    {batchUploading ? (
                      <>
                        <div className="auth-spinner" style={{ width: "16px", height: "16px" }} />
                        <span>Securing Evidence in Vault...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud size={16} />
                        <span>{uploadFilesQueue.length > 0 ? `Save & Upload Evidence (${uploadFilesQueue.length})` : "Save & Upload Evidence"}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 1B: EVIDENCE INSPECTION & LIVE HASH RE-VERIFICATION */}
        {inspectEvidence && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: "700px", width: "100%", maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="case-number-pill">{inspectEvidence.id.substring(0, 13)}...</span>
                  <h3>Evidence Artifact Dossier</h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setInspectEvidence(null)}
                >
                  &times;
                </button>
              </div>

              <div className="modal-body" style={{ flex: "1 1 auto", overflowY: "auto", padding: "22px 26px" }}>
                {/* Visual Artifact Preview for Images */}
                <EvidenceArtifactViewer evidence={inspectEvidence} maxHeight="340px" />

                <div className="report-detail-grid">
                  <div className="report-detail-item">
                    <span className="report-detail-label">File Name</span>
                    <span className="report-detail-val" style={{ fontWeight: 700 }}>{inspectEvidence.file_name}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Category</span>
                    <span className="report-detail-val">{inspectEvidence.category || "Digital Artifact"}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">File Size</span>
                    <span className="report-detail-val" style={{ fontFamily: "var(--font-mono)" }}>
                      {formatBytes(inspectEvidence.file_size)} ({inspectEvidence.file_size?.toLocaleString()} bytes)
                    </span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Integrity Status</span>
                    <div>
                      <span className="badge badge-emerald">
                        <CheckCircle2 size={12} />
                        <span>{inspectEvidence.integrity_status || "VERIFIED"}</span>
                      </span>
                    </div>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Acquisition Source</span>
                    <span className="report-detail-val">{inspectEvidence.source || "Investigation Intake"}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Uploaded By</span>
                    <span className="report-detail-val">{inspectEvidence.uploader_email || "Investigator"}</span>
                  </div>

                  <div className="report-detail-item" style={{ gridColumn: "1 / -1" }}>
                    <span className="report-detail-label">Acquisition Timestamp</span>
                    <span className="report-detail-val">{formatDate(inspectEvidence.created_at)}</span>
                  </div>
                </div>

                {inspectEvidence.description && (
                  <div className="form-group" style={{ marginBottom: "16px" }}>
                    <label className="form-label">Custody Description</label>
                    <div style={{ padding: "10px 14px", background: "var(--bg-card-secondary)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                      {inspectEvidence.description}
                    </div>
                  </div>
                )}

                {/* Master SHA-256 Checksum Fingerprint */}
                <div className="form-group" style={{ marginBottom: "20px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
                    <label className="form-label">Master Cryptographic SHA-256 Fingerprint</label>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: "4px 8px", fontSize: "0.725rem" }}
                      onClick={() => copyHash(inspectEvidence.hash, inspectEvidence.id)}
                    >
                      {copiedHashId === inspectEvidence.id ? <Check size={12} className="text-emerald" /> : <Copy size={12} />}
                      <span>{copiedHashId === inspectEvidence.id ? "Copied" : "Copy Hash"}</span>
                    </button>
                  </div>
                  <code style={{ display: "block", padding: "10px 12px", background: "#050811", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", color: "var(--accent-cyan)", fontSize: "0.775rem", wordBreak: "break-all", fontFamily: "var(--font-mono)" }}>
                    {inspectEvidence.hash}
                  </code>
                </div>

                {/* Interactive Bit-for-Bit Hash Re-Verification Tool */}
                <div style={{ padding: "16px", background: "var(--bg-card-secondary)", border: "1px solid var(--border-medium)", borderRadius: "var(--radius-md)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <RefreshCw size={16} className="text-cyan" />
                      <h4 style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
                        Live Cryptographic Integrity Verification
                      </h4>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: "4px 10px", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      onClick={handleVerifyStoredVault}
                      disabled={reverifying}
                    >
                      <RefreshCw size={12} className={reverifying ? "btn-spinner" : ""} />
                      <span>Verify Stored Vault File</span>
                    </button>
                  </div>

                  <p style={{ fontSize: "0.785rem", color: "var(--text-secondary)", marginBottom: "12px" }}>
                    Verify the stored vault artifact directly, or select a local copy of this file to compute its current SHA-256 hash and verify integrity against the stored master fingerprint.
                  </p>

                  <form onSubmit={handleLiveReverify} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <input
                        type="file"
                        className="form-input form-file-input"
                        style={{ flex: 1 }}
                        onChange={(e) => {
                          setReverifyFile(e.target.files[0] || null);
                          setReverifyResult(null);
                        }}
                      />
                      <button
                        type="submit"
                        className="btn-primary"
                        disabled={!reverifyFile || reverifying}
                      >
                        {reverifying ? "Hashing..." : "Verify Local File"}
                      </button>
                    </div>

                    {reverifyResult && (
                      <div className={`hash-verification-banner ${reverifyResult.verified ? "hash-match-box" : "hash-mismatch-box"}`}>
                        {reverifyResult.verified ? (
                          <CheckCircle2 size={20} className="text-emerald" style={{ flexShrink: 0 }} />
                        ) : (
                          <AlertTriangle size={20} className="text-rose" style={{ flexShrink: 0 }} />
                        )}
                        <div>
                          <strong>{reverifyResult.verified ? "INTEGRITY MATCH CONFIRMED (100% BIT-FOR-BIT)" : "INTEGRITY WARNING: HASH MISMATCH DETECTED"}</strong>
                          <div style={{ fontSize: "0.75rem", marginTop: "4px", fontFamily: "var(--font-mono)", wordBreak: "break-all" }}>
                            Computed: {reverifyResult.calculatedHash}
                          </div>
                        </div>
                      </div>
                    )}
                  </form>
                </div>
              </div>

              <div className="modal-actions" style={{ padding: "16px 26px", borderTop: "1px solid var(--border-subtle)", justifyContent: "space-between" }}>
                <Link
                  to={`/evidence/${inspectEvidence.id}`}
                  className="btn-secondary"
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <ExternalLink size={14} />
                  <span>Full Inspector View</span>
                </Link>

                <div style={{ display: "flex", gap: "10px" }}>
                  <button
                    type="button"
                    className="btn-danger-outline"
                    onClick={() => handleDeleteEvidence(inspectEvidence.id, inspectEvidence.file_name)}
                  >
                    <Trash2 size={14} />
                    <span>Delete Artifact</span>
                  </button>

                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setInspectEvidence(null)}
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: ADD TIMELINE EVENT */}
        {timelineModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Log Timeline Milestone</h3>
                <button type="button" className="modal-close-btn" onClick={() => setTimelineModalOpen(false)}>&times;</button>
              </div>

              <form onSubmit={handleAddTimeline} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Event Headline *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="e.g. Initial Compromise Vector Identified"
                    value={timelineForm.title}
                    onChange={(e) => setTimelineForm({ ...timelineForm, title: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Event Type</label>
                  <select
                    className="form-input"
                    value={timelineForm.eventType}
                    onChange={(e) => setTimelineForm({ ...timelineForm, eventType: e.target.value })}
                  >
                    <option value="INITIAL_COMPROMISE">Initial Compromise</option>
                    <option value="LATERAL_MOVEMENT">Lateral Movement</option>
                    <option value="DATA_EXFILTRATION">Data Exfiltration</option>
                    <option value="CONTAINMENT_ACTION">Containment Action</option>
                    <option value="INVESTIGATION_UPDATE">Investigation Update</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Event Details</label>
                  <textarea
                    rows={3}
                    className="form-input form-textarea"
                    placeholder="Provide technical specifics or observations..."
                    value={timelineForm.description}
                    onChange={(e) => setTimelineForm({ ...timelineForm, description: e.target.value })}
                  />
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn-secondary" onClick={() => setTimelineModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn-primary">Log Event</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 3: ADD NOTE */}
        {noteModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Record Case Observation</h3>
                <button type="button" className="modal-close-btn" onClick={() => setNoteModalOpen(false)}>&times;</button>
              </div>

              <form onSubmit={handleAddNote} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Note Subject</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Witness Interview Summary"
                    value={noteForm.title}
                    onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Note Content *</label>
                  <textarea
                    rows={4}
                    required
                    className="form-input form-textarea"
                    placeholder="Record your investigative observations..."
                    value={noteForm.content}
                    onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                  />
                </div>

                <div className="modal-checkbox-row">
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "var(--text-primary)" }}>
                    <input
                      type="checkbox"
                      checked={noteForm.isConfidential}
                      onChange={(e) => setNoteForm({ ...noteForm, isConfidential: e.target.checked })}
                    />
                    <span>Mark as Confidential / Sensitive Clearance Only</span>
                  </label>
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn-secondary" onClick={() => setNoteModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn-primary">Save Note</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 4: RUN AI ANALYSIS */}
        {analysisModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>AI Evidence Analysis</h3>
                <button type="button" className="modal-close-btn" onClick={() => setAnalysisModalOpen(false)}>&times;</button>
              </div>

              <form onSubmit={handleRunAnalysis} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Target Evidence Artifact *</label>
                  <select
                    className="form-input"
                    required
                    value={analysisForm.evidenceId}
                    onChange={(e) => setAnalysisForm({ ...analysisForm, evidenceId: e.target.value })}
                  >
                    <option value="">-- Select an uploaded artifact --</option>
                    {evidenceList.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.file_name} ({ev.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Analysis Pipeline</label>
                  <select
                    className="form-input"
                    value={analysisForm.analysisType}
                    onChange={(e) => setAnalysisForm({ ...analysisForm, analysisType: e.target.value })}
                  >
                    <option value="DOCUMENT_SUMMARIZATION">Document Summarization & Entity Extraction</option>
                    <option value="SUSPICIOUS_CONTENT">Suspicious Pattern & Entropy Scan</option>
                    <option value="TEXT_EXTRACTION">Structured Text & Header Extraction</option>
                    <option value="IMAGE_OBJECT_DETECTION">Visual Artifact & OCR Inspection</option>
                  </select>
                </div>

                <div className="ai-notice-box">
                  <Sparkles size={16} className="text-cyan" />
                  <span>
                    Analysis will execute in advisory mode. Original evidence files are never modified or overwritten.
                  </span>
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn-secondary" onClick={() => setAnalysisModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={analyzing}>
                    {analyzing ? "Running Pipeline..." : "Execute AI Analysis"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 5: EDIT CASE */}
        {editCaseModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Edit Case Information</h3>
                <button type="button" className="modal-close-btn" onClick={() => setEditCaseModalOpen(false)}>&times;</button>
              </div>

              <form onSubmit={handleUpdateCase} className="modal-form">
                <div className="form-group">
                  <label className="form-label">Case Title *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={editFormData.title}
                    onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  />
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select
                      className="form-input"
                      value={editFormData.priority}
                      onChange={(e) => setEditFormData({ ...editFormData, priority: e.target.value })}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select
                      className="form-input"
                      value={editFormData.status}
                      onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                    >
                      <option value="OPEN">Open</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="CLOSED">Closed</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Location / Systems</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editFormData.location}
                    onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Synopsis</label>
                  <textarea
                    rows={4}
                    className="form-input form-textarea"
                    value={editFormData.description}
                    onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  />
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn-secondary" onClick={() => setEditCaseModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn-primary">Save Changes</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
