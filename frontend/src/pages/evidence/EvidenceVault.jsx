import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import evidenceService from "../../services/evidenceService";
import caseService from "../../services/caseService";
import timelineService from "../../services/timelineService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate, formatBytes, calculateFileHash } from "../../utils/crypto";
import {
  FileCheck,
  ShieldCheck,
  UploadCloud,
  Search,
  Filter,
  Grid,
  List,
  Eye,
  Trash2,
  Lock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Hash,
  ExternalLink,
  PlusCircle,
  File,
  MapPin,
  Briefcase,
  Layers,
  Activity,
} from "lucide-react";
import EvidenceArtifactViewer from "../../components/evidence/EvidenceArtifactViewer";
import { isImageArtifact } from "../../utils/artifactStore";

export default function EvidenceVault() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [evidenceList, setEvidenceList] = useState([]);
  const [casesList, setCasesList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & View Mode
  const [viewMode, setViewMode] = useState("cards"); // 'cards' | 'table'
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [caseFilter, setCaseFilter] = useState("ALL");
  const [copiedHashId, setCopiedHashId] = useState(null);

  // Upload Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [uploadFilesQueue, setUploadFilesQueue] = useState([]);
  const [uploadCategory, setUploadCategory] = useState("Digital Document");
  const [uploadSource, setUploadSource] = useState("Direct Acquisition / Forensic Image");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadDragActive, setUploadDragActive] = useState(false);
  const [batchUploading, setBatchUploading] = useState(false);

  // Details & Live Verification Modal State
  const [inspectEvidence, setInspectEvidence] = useState(null);
  const [reverifyFile, setReverifyFile] = useState(null);
  const [reverifying, setReverifying] = useState(false);
  const [reverifyResult, setReverifyResult] = useState(null);

  useEffect(() => {
    loadVaultData();
  }, []);

  const loadVaultData = async () => {
    setLoading(true);
    try {
      const [allEvidence, cases] = await Promise.all([
        evidenceService.getAllEvidence(),
        caseService.getCases({ limit: 100 }),
      ]);
      setEvidenceList(allEvidence || []);
      setCasesList(cases || []);
      if (cases && cases.length > 0) {
        setSelectedCaseId((prev) => prev || cases[0].id);
      }
    } catch (err) {
      console.error("Vault load error:", err);
      toast.error("Failed to load evidence vault records");
    } finally {
      setLoading(false);
    }
  };

  const copyHash = (hash, id) => {
    navigator.clipboard.writeText(hash);
    setCopiedHashId(id);
    toast.success("SHA-256 checksum copied to clipboard");
    setTimeout(() => setCopiedHashId(null), 2000);
  };

  // Multi-File Upload Queue Handler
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

  // Batch Upload Submit
  const handleBatchUpload = async (e) => {
    e.preventDefault();
    if (uploadFilesQueue.length === 0) {
      toast.error("Please select at least one evidence file or image to secure.");
      return;
    }

    setBatchUploading(true);
    let successCount = 0;
    try {
      let targetCaseId = selectedCaseId;

      // Auto-resolve case if not explicitly chosen
      if (!targetCaseId) {
        if (casesList.length > 0) {
          targetCaseId = casesList[0].id;
          setSelectedCaseId(targetCaseId);
        } else {
          // Auto-create initial case container for evidence vault
          const createdCase = await caseService.createCase({
            title: "Evidence Vault Intake Incident",
            description: "Default digital evidence repository container",
            category: "Digital Incident",
            priority: "MEDIUM",
            status: "OPEN",
            location: "Forensic Evidence Vault",
          }, user);
          targetCaseId = createdCase.id;
          setSelectedCaseId(targetCaseId);
        }
      }

      for (const item of uploadFilesQueue) {
        const record = await evidenceService.uploadEvidence({
          caseId: targetCaseId,
          file: item.file,
          description: item.description || uploadDesc || "Secured forensic artifact",
          category: item.category || uploadCategory || "Digital Document",
          source: item.source || uploadSource || "Direct Acquisition",
          user,
        });

        // Add chronological milestone to the case
        await timelineService.addEvent({
          caseId: targetCaseId,
          title: `Evidence Vault Upload: ${item.file.name}`,
          description: `Cryptographic SHA-256: ${record.hash.substring(0, 24)}...`,
          eventType: "EVIDENCE_UPLOAD",
          user,
        });

        successCount++;
      }

      toast.success(`Successfully secured ${successCount} evidence artifact${successCount > 1 ? "s" : ""} in vault.`);
      setUploadModalOpen(false);
      setUploadFilesQueue([]);
      setUploadDesc("");
      loadVaultData();
    } catch (err) {
      toast.error(err.message || "Failed during evidence upload");
    } finally {
      setBatchUploading(false);
    }
  };

  // Delete Evidence Handler
  const handleDeleteEvidence = async (evidenceId, fileName) => {
    if (!window.confirm(`Are you sure you want to remove artifact "${fileName}" from the vault?`)) {
      return;
    }
    try {
      await evidenceService.deleteEvidence(evidenceId, user);
      toast.success(`Evidence artifact "${fileName}" removed.`);
      if (inspectEvidence?.id === evidenceId) {
        setInspectEvidence(null);
      }
      loadVaultData();
    } catch (err) {
      toast.error(err.message || "Failed to delete evidence record");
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
      loadVaultData();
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
      loadVaultData();
    } catch (err) {
      toast.error("Vault verification failed: " + err.message);
    } finally {
      setReverifying(false);
    }
  };

  // Filtered Evidence
  const filteredEvidence = evidenceList.filter((ev) => {
    if (categoryFilter !== "ALL" && ev.category !== categoryFilter) return false;
    if (caseFilter !== "ALL" && ev.case_id !== caseFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        ev.file_name.toLowerCase().includes(q) ||
        (ev.hash && ev.hash.toLowerCase().includes(q)) ||
        (ev.category && ev.category.toLowerCase().includes(q)) ||
        (ev.source && ev.source.toLowerCase().includes(q)) ||
        (ev.description && ev.description.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalVaultBytes = evidenceList.reduce((acc, curr) => acc + (curr.file_size || 0), 0);
  const verifiedCount = evidenceList.filter((e) => e.integrity_status === "VERIFIED").length;

  return (
    <AppLayout>
      <div className="cases-page-container">
        {/* Page Header */}
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Digital Evidence Vault</h1>
            <p className="page-main-sub">
              Centralized repository for cryptographically fingerprinted digital artifacts, packet captures, disk images, and evidence logs.
            </p>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setUploadFilesQueue([]);
              if (casesList.length > 0 && !selectedCaseId) {
                setSelectedCaseId(casesList[0].id);
              }
              setUploadModalOpen(true);
            }}
          >
            <UploadCloud size={16} />
            <span>Upload Evidence Artifact</span>
          </button>
        </div>

        {/* Quick Statistics Strip */}
        <div className="evidence-stats-strip">
          <div className="evidence-stat-box">
            <div className="evidence-stat-icon">
              <FileCheck size={20} />
            </div>
            <div>
              <div className="evidence-stat-num">{evidenceList.length}</div>
              <div className="evidence-stat-label">Total Vault Artifacts</div>
            </div>
          </div>

          <div className="evidence-stat-box">
            <div className="evidence-stat-icon" style={{ color: "var(--accent-emerald)", background: "rgba(16, 185, 129, 0.1)", borderColor: "rgba(16, 185, 129, 0.3)" }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="evidence-stat-num">{verifiedCount}</div>
              <div className="evidence-stat-label">SHA-256 Verified</div>
            </div>
          </div>

          <div className="evidence-stat-box">
            <div className="evidence-stat-icon" style={{ color: "var(--accent-cyan)", background: "rgba(0, 242, 254, 0.1)", borderColor: "rgba(0, 242, 254, 0.3)" }}>
              <Layers size={20} />
            </div>
            <div>
              <div className="evidence-stat-num">{formatBytes(totalVaultBytes)}</div>
              <div className="evidence-stat-label">Total Vault Size</div>
            </div>
          </div>

          <div className="evidence-stat-box">
            <div className="evidence-stat-icon" style={{ color: "var(--accent-amber)", background: "rgba(245, 158, 11, 0.1)", borderColor: "rgba(245, 158, 11, 0.3)" }}>
              <Briefcase size={20} />
            </div>
            <div>
              <div className="evidence-stat-num">{casesList.length}</div>
              <div className="evidence-stat-label">Associated Cases</div>
            </div>
          </div>
        </div>

        {/* Forensic Security Banner */}
        <div className="ai-notice-box" style={{ background: "rgba(0, 242, 254, 0.05)", border: "1px solid rgba(0, 242, 254, 0.25)" }}>
          <Lock size={18} className="text-cyan" style={{ flexShrink: 0 }} />
          <div>
            <strong>Forensic Chain of Custody Active:</strong> Every uploaded artifact is fingerprinted with native SHA-256 hashes on the client before storage. Artifacts cannot be modified after registration to ensure judicial and investigative admissibility.
          </div>
        </div>

        {/* Filter and View Mode Toolbar */}
        <div className="filter-toolbar-card" style={{ margin: 0 }}>
          <div className="input-with-icon search-input-wrap">
            <Search size={18} className="input-icon" />
            <input
              type="text"
              className="form-input"
              placeholder="Search by file name, category, source, or SHA-256 hash..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <select
              className="form-select-sm"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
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

            {casesList.length > 0 && (
              <select
                className="form-select-sm"
                value={caseFilter}
                onChange={(e) => setCaseFilter(e.target.value)}
              >
                <option value="ALL">All Cases</option>
                {casesList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.case_number} - {c.title.substring(0, 24)}...
                  </option>
                ))}
              </select>
            )}

            <div className="evidence-view-toggle">
              <button
                type="button"
                className={`evidence-toggle-btn ${viewMode === "cards" ? "active" : ""}`}
                onClick={() => setViewMode("cards")}
                title="Grid Card View"
              >
                <Grid size={16} />
              </button>
              <button
                type="button"
                className={`evidence-toggle-btn ${viewMode === "table" ? "active" : ""}`}
                onClick={() => setViewMode("table")}
                title="Audit Table View"
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="loading-state-card">
            <div className="auth-spinner" />
            <p>Loading secured evidence records from vault...</p>
          </div>
        ) : evidenceList.length === 0 ? (
          <div className="empty-panel-state">
            <FileCheck size={48} className="empty-icon" />
            <h3>No Evidence Files Secured Yet</h3>
            <p>Upload digital crime evidence, network traces, memory dumps, or documents to compute cryptographic SHA-256 fingerprints.</p>
            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: "16px" }}
              onClick={() => {
                setUploadFilesQueue([]);
                if (casesList.length > 0 && !selectedCaseId) {
                  setSelectedCaseId(casesList[0].id);
                }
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
            <h3>No Evidence Matches Search Criteria</h3>
            <p>Try clearing your search query or adjusting the category and case filters.</p>
          </div>
        ) : viewMode === "cards" ? (
          /* CARDS VIEW */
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
                <p className="evidence-desc">{ev.description || "No custody description recorded."}</p>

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

                  <Link
                    to={`/evidence/${ev.id}`}
                    className="btn-secondary"
                    style={{ padding: "8px 12px", fontSize: "0.8rem" }}
                    title="Open Full Page Inspector"
                  >
                    <ExternalLink size={14} />
                  </Link>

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
          /* TABULAR AUDIT LEDGER VIEW */
          <div className="panel-card" style={{ padding: 0 }}>
            <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Artifact File Name</th>
                    <th>Category</th>
                    <th>Size</th>
                    <th>SHA-256 Master Checksum</th>
                    <th>Acquisition Source</th>
                    <th>Acquired On</th>
                    <th>Integrity Status</th>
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
                      <td style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{ev.source || "Direct Upload"}</td>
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
                              evidenceService.logEvidenceViewed(ev.id, user);
                            }}
                          >
                            <Eye size={13} />
                            <span>Details</span>
                          </button>

                          <Link
                            to={`/evidence/${ev.id}`}
                            className="btn-secondary"
                            style={{ padding: "5px 8px" }}
                            title="Full Inspector View"
                          >
                            <ExternalLink size={13} />
                          </Link>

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

        {/* UPLOAD EVIDENCE MODAL */}
        {uploadModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: "680px", width: "100%", maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <UploadCloud size={20} className="text-cyan" />
                  <h3>Upload Evidence to Vault</h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setUploadModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleBatchUpload} className="modal-form-wrapper" style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" }}>
                <div className="modal-body" style={{ flex: "1 1 auto", overflowY: "auto", minHeight: 0, padding: "20px 24px" }}>
                  {/* Target Case Selector */}
                  <div className="form-group">
                    <label className="form-label">Associated Investigation Case</label>
                    {casesList.length > 0 ? (
                      <select
                        className="form-input"
                        value={selectedCaseId}
                        onChange={(e) => setSelectedCaseId(e.target.value)}
                      >
                        {casesList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.case_number} - {c.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div style={{ fontSize: "0.85rem", color: "var(--accent-amber)" }}>
                        No existing cases found. A dedicated evidence repository case will be created automatically.
                      </div>
                    )}
                  </div>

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
                      onClick={() => document.getElementById("vault-file-input").click()}
                    >
                      <UploadCloud size={36} className="text-cyan" />
                      <p>
                        Drag & drop digital artifacts here, or <strong>browse local disk</strong>
                      </p>
                      <small>All files will receive a cryptographic SHA-256 fingerprint upon selection.</small>
                      <input
                        id="vault-file-input"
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

                  {/* Queue Preview */}
                  {uploadFilesQueue.length > 0 && (
                    <div className="form-group">
                      <label className="form-label">Selected Artifacts Queue ({uploadFilesQueue.length})</label>
                      <div className="file-items-list" style={{ maxHeight: "180px", overflowY: "auto" }}>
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
                                    <span className="text-amber">Computing SHA-256...</span>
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

                  {/* Metadata Fields */}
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
                        placeholder="e.g., Server /var/log or Workstation RAM"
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

        {/* EVIDENCE INSPECTION & LIVE RE-VERIFICATION MODAL */}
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

                {/* Live Hash Re-Verification Tool */}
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
                    Verify the stored artifact directly, or select a local custody file on your machine to compute its SHA-256 hash and verify bit-for-bit authenticity against the stored master fingerprint.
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
      </div>
    </AppLayout>
  );
}
