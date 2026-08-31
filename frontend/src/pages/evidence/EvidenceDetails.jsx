import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import evidenceService from "../../services/evidenceService";
import caseService from "../../services/caseService";
import auditService from "../../services/auditService";
import analysisService from "../../services/analysisService";
import AppLayout from "../../components/layout/AppLayout";
import EvidenceArtifactViewer from "../../components/evidence/EvidenceArtifactViewer";
import { formatDate, formatBytes } from "../../utils/crypto";
import {
  FileCheck,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Trash2,
  RefreshCw,
  Cpu,
  Clock,
  User,
  Tag,
  Hash,
  FileText,
  Activity,
  Copy,
  Check,
  FileUp,
  History,
  Lock,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";

export default function EvidenceDetails() {
  const { evidenceId } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [evidence, setEvidence] = useState(null);
  const [caseRecord, setCaseRecord] = useState(null);
  const [analysisJobs, setAnalysisJobs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Verification state
  const [verificationFile, setVerificationFile] = useState(null);
  const [resyncFile, setResyncFile] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyingStored, setVerifyingStored] = useState(false);
  const [resyncing, setResyncing] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    loadEvidenceData();
  }, [evidenceId]);

  const loadEvidenceData = async () => {
    setLoading(true);
    try {
      const ev = await evidenceService.getEvidenceById(evidenceId);
      if (!ev) {
        toast.error("Evidence artifact not found");
        navigate("/cases");
        return;
      }
      setEvidence(ev);

      // Log evidence viewed in audit trail
      evidenceService.logEvidenceViewed(ev.id, user);

      if (ev.case_id) {
        const c = await caseService.getCaseById(ev.case_id);
        setCaseRecord(c);
      }

      const [jobs, logs] = await Promise.all([
        analysisService.getAnalysisByEvidence(ev.id),
        auditService.getLogs({ evidenceId: ev.id, limit: 50 }),
      ]);

      setAnalysisJobs(jobs || []);
      setAuditLogs(logs || []);
    } catch (err) {
      toast.error(err.message || "Failed to load evidence");
    } finally {
      setLoading(false);
    }
  };

  // Real Web Crypto SHA-256 Verification from Supabase Storage / Vault
  const handleVerifyIntegrity = async () => {
    setVerifyingStored(true);
    try {
      const result = await evidenceService.verifyIntegrity(evidence, null, user);
      setVerificationResult(result);
      if (result.verified) {
        toast.success("Integrity Verified: 100% SHA-256 match confirmed. Artifact is tamper-free.");
      } else {
        toast.error("Integrity Check Failed: The current file hash differs from the registered hash.");
      }
      setEvidence(result.evidence || evidence);

      // Refresh audit logs
      const updatedLogs = await auditService.getLogs({ evidenceId: evidence.id, limit: 50 });
      setAuditLogs(updatedLogs || []);
    } catch (err) {
      toast.error(err.message || "Integrity verification failed");
    } finally {
      setVerifyingStored(false);
    }
  };

  // Cross-Verify against selected local file
  const handleVerifyLocalFile = async (e) => {
    e.preventDefault();
    if (!verificationFile) {
      toast.error("Please select a local file to compare against the master hash.");
      return;
    }
    setVerifying(true);
    try {
      const result = await evidenceService.verifyIntegrity(evidence.id, verificationFile, user);
      setVerificationResult(result);
      if (result.verified) {
        toast.success("Integrity Verified: Local file bit-for-bit matches registered master SHA-256 fingerprint.");
      } else {
        toast.error("Integrity Check Failed: The local file hash differs from the registered master hash.");
      }
      setEvidence(result.evidence || evidence);

      // Refresh audit logs
      const updatedLogs = await auditService.getLogs({ evidenceId: evidence.id, limit: 50 });
      setAuditLogs(updatedLogs || []);
    } catch (err) {
      toast.error(err.message || "Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  // Re-Sync missing binary to cloud storage vault (with strict hash pre-verification)
  const handleResyncStoredBinary = async (e) => {
    e.preventDefault();
    if (!resyncFile) {
      toast.error("Please select the original file to re-sync.");
      return;
    }
    setResyncing(true);
    try {
      const result = await evidenceService.resyncStoredBinary(evidence, resyncFile, user);
      setVerificationResult(result);
      toast.success("Binary re-synced and verified! 100% SHA-256 match confirmed.");
      setEvidence(result.evidence || evidence);
      setResyncFile(null);

      // Refresh audit logs
      const updatedLogs = await auditService.getLogs({ evidenceId: evidence.id, limit: 50 });
      setAuditLogs(updatedLogs || []);
    } catch (err) {
      toast.error(err.message || "Re-sync failed");
    } finally {
      setResyncing(false);
    }
  };

  const copyMasterHash = () => {
    if (!evidence?.hash) return;
    navigator.clipboard.writeText(evidence.hash);
    setCopiedHash(true);
    toast.success("SHA-256 master fingerprint copied to clipboard");
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const handleDeleteEvidence = async () => {
    if (!window.confirm("Are you sure you want to remove this evidence artifact from the vault?")) {
      return;
    }
    try {
      await evidenceService.deleteEvidence(evidence.id, user);
      toast.success("Evidence record removed");
      if (evidence.case_id) {
        navigate(`/cases/${evidence.case_id}`);
      } else {
        navigate("/cases");
      }
    } catch (err) {
      toast.error(err.message || "Failed to delete evidence");
    }
  };

  if (loading || !evidence) {
    return (
      <AppLayout>
        <div className="loading-state-card">
          <div className="auth-spinner" />
          <p>Loading cryptographic evidence record...</p>
        </div>
      </AppLayout>
    );
  }

  const isVerified = evidence.integrity_status === "VERIFIED";

  return (
    <AppLayout>
      <div className="evidence-details-container">
        {/* Navigation Back */}
        <div className="back-nav-bar">
          <Link to={evidence.case_id ? `/cases/${evidence.case_id}` : "/cases"} className="back-link">
            <ArrowLeft size={16} />
            <span>Return to Case {caseRecord?.case_number || "Dossier"}</span>
          </Link>
        </div>

        {/* Evidence Header */}
        <div className="evidence-header-panel">
          <div className="evidence-header-left">
            <div className="evidence-icon-large">
              <FileCheck size={32} />
            </div>
            <div>
              <div className="evidence-type-row">
                <span className="badge badge-cyan">{evidence.category || "Digital Artifact"}</span>
                <span className={`badge ${isVerified ? "badge-emerald" : "badge-critical"}`}>
                  <CheckCircle2 size={13} />
                  <span>{isVerified ? "INTEGRITY VERIFIED" : "WARNING: INTEGRITY MISMATCH"}</span>
                </span>
                <span className="badge badge-open">STATUS: {evidence.status || "SECURED"}</span>
              </div>
              <h1 className="evidence-title-main">{evidence.file_name}</h1>
              <p className="evidence-desc-main">{evidence.description || "Digital investigation artifact preserved in vault."}</p>
            </div>
          </div>

          <div className="evidence-header-actions">
            <button
              type="button"
              className="btn-danger-outline"
              onClick={handleDeleteEvidence}
            >
              <Trash2 size={15} />
              <span>Delete Artifact</span>
            </button>
          </div>
        </div>

        {/* Visual Artifact Preview Panel */}
        <div className="panel-card" style={{ marginBottom: "24px" }}>
          <EvidenceArtifactViewer evidence={evidence} maxHeight="450px" />
        </div>

        {/* 2-Column Split: Integrity Inspector & Forensic Metadata */}
        <div className="evidence-grid-2col">
          {/* Column 1: Cryptographic Integrity Verification Tool */}
          <div className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <ShieldCheck size={18} className="text-cyan" />
                <h2>Cryptographic Integrity & Verification</h2>
              </div>
              <span className="badge badge-emerald">SHA-256</span>
            </div>

            <div className="panel-body">
              {/* Registered Master Hash */}
              <div className="fingerprint-display-box">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                  <span className="box-label">REGISTERED SHA-256 MASTER HASH:</span>
                  <button
                    type="button"
                    className="file-remove-btn"
                    style={{ padding: "3px 6px", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                    onClick={copyMasterHash}
                    title="Copy SHA-256 Checksum"
                  >
                    {copiedHash ? <Check size={12} className="text-emerald" /> : <Copy size={12} />}
                    <span>{copiedHash ? "Copied" : "Copy Hash"}</span>
                  </button>
                </div>
                <code className="fingerprint-code">{evidence.hash}</code>
              </div>

              {/* Status Strip */}
              <div className="integrity-status-strip">
                <div className="status-item">
                  <span className="status-label">Current Status</span>
                  <span className={`status-val ${isVerified ? "text-emerald" : "text-rose"}`}>
                    {isVerified ? "VERIFIED — TAMPER-FREE" : "INTEGRITY CHECK FAILED"}
                  </span>
                </div>
                <div className="status-item">
                  <span className="status-label">Hashing Standard</span>
                  <span className="status-val">{evidence.hash_algorithm || "SHA-256 (Web Crypto API)"}</span>
                </div>
                <div className="status-item">
                  <span className="status-label">Last Integrity Audit</span>
                  <span className="status-val">
                    {evidence.last_verified_at ? formatDate(evidence.last_verified_at) : "Integrity not recently verified"}
                  </span>
                </div>
              </div>

              {/* Main Primary Action: Verify Integrity Button */}
              <div style={{ marginTop: "20px", padding: "18px", background: "rgba(0, 242, 254, 0.04)", border: "1px solid rgba(0, 242, 254, 0.22)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                  <h4 style={{ margin: 0, fontSize: "0.95rem", color: "var(--text-primary)", fontWeight: 700 }}>
                    Evidence Integrity Verification
                  </h4>
                  <span style={{ fontSize: "0.75rem", color: "var(--accent-cyan)", fontFamily: "var(--font-mono)" }}>
                    Web Crypto API
                  </span>
                </div>

                <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: "0 0 14px 0", lineHeight: 1.5 }}>
                  Retrieves the authentic evidence file directly from storage, recalculates its 64-character SHA-256 digest in real-time in the browser, compares it against the registered master hash, and records the audit trail.
                </p>

                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: "100%", justifyContent: "center", padding: "10px 16px", fontSize: "0.9rem", fontWeight: 700 }}
                  onClick={handleVerifyIntegrity}
                  disabled={verifyingStored || verifying}
                >
                  <RefreshCw size={16} className={verifyingStored ? "btn-spinner" : ""} />
                  <span>{verifyingStored ? "Verifying... (Recalculating SHA-256)" : "Verify Integrity"}</span>
                </button>
              </div>

              {/* Verification Details Breakdown */}
              {verificationResult && (
                <div
                  className={`verification-result-box ${verificationResult.verified ? "result-pass" : "result-fail"}`}
                  style={{ marginTop: "20px" }}
                >
                  <div className="result-header">
                    {verificationResult.verified ? (
                      <CheckCircle2 size={22} className="text-emerald" style={{ flexShrink: 0 }} />
                    ) : (
                      <AlertTriangle size={22} className="text-rose" style={{ flexShrink: 0 }} />
                    )}
                    <div>
                      <strong style={{ fontSize: "0.95rem", display: "block" }}>
                        {verificationResult.verified
                          ? "✅ Integrity Verified — Tamper-Free"
                          : "⚠️ Integrity Check Failed — the current file hash differs from the registered hash."}
                      </strong>
                      <span style={{ fontSize: "0.785rem", opacity: 0.85, marginTop: "2px", display: "block" }}>
                        {verificationResult.verified
                          ? "Bit-for-bit cryptographic match confirmed. The evidence artifact has remained completely unmodified."
                          : "The recalculated SHA-256 hash does not match the registered hash. Note: This indicates an integrity mismatch, not necessarily intentional tampering."}
                      </span>
                    </div>
                  </div>

                  <div style={{ marginTop: "14px", padding: "12px", background: "rgba(0, 0, 0, 0.4)", borderRadius: "var(--radius-sm)", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px", fontSize: "0.785rem" }}>
                      <div>
                        <span style={{ color: "var(--text-muted)", display: "block" }}>Verification Timestamp:</span>
                        <strong style={{ color: "var(--text-primary)" }}>{formatDate(verificationResult.timestamp)}</strong>
                      </div>
                      <div>
                        <span style={{ color: "var(--text-muted)", display: "block" }}>Verified By:</span>
                        <strong style={{ color: "var(--text-primary)" }}>{verificationResult.verifierEmail || user?.email || "Investigator"}</strong>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div>
                        <span style={{ fontSize: "0.725rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Registered SHA-256 Master Hash:
                        </span>
                        <code style={{ display: "block", wordBreak: "break-all", marginTop: "2px", color: "var(--accent-cyan)", fontSize: "0.775rem" }}>
                          {verificationResult.storedHash}
                        </code>
                      </div>
                      <div>
                        <span style={{ fontSize: "0.725rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Recalculated SHA-256 Live Hash:
                        </span>
                        <code style={{ display: "block", wordBreak: "break-all", marginTop: "2px", color: verificationResult.verified ? "var(--accent-emerald)" : "var(--accent-rose)", fontSize: "0.775rem" }}>
                          {verificationResult.calculatedHash}
                        </code>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Action 2: Independent Local File Cross-Check */}
              <form onSubmit={handleVerifyLocalFile} className="verify-tool-form" style={{ marginTop: "22px" }}>
                <h4>Cross-Verify Against Local Custody File</h4>
                <p className="tool-helper">
                  Select a local copy of this file from your disk to verify bit-for-bit authenticity against the registered master fingerprint.
                </p>

                <input
                  type="file"
                  className="form-input form-file-input"
                  onChange={(e) => setVerificationFile(e.target.files[0] || null)}
                />

                <button
                  type="submit"
                  className="btn-secondary"
                  style={{ marginTop: "10px" }}
                  disabled={verifying || verifyingStored || resyncing || !verificationFile}
                >
                  <FileUp size={15} className={verifying ? "btn-spinner" : ""} />
                  <span>{verifying ? "Verifying Local File..." : "Verify Selected Local File"}</span>
                </button>
              </form>

              {/* Action 3: Re-Sync Missing Binary to Storage Vault */}
              <form onSubmit={handleResyncStoredBinary} className="verify-tool-form" style={{ marginTop: "22px", borderTop: "1px solid var(--border-subtle)", paddingTop: "18px" }}>
                <h4 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <RefreshCw size={15} className="text-cyan" />
                  <span>Re-Sync Stored Binary</span>
                </h4>
                <p className="tool-helper">
                  If the storage object was not stored in the cloud bucket during intake, select the original file to verify its SHA-256 fingerprint and upload it directly to the canonical vault path.
                </p>

                <input
                  type="file"
                  className="form-input form-file-input"
                  onChange={(e) => setResyncFile(e.target.files[0] || null)}
                />

                <button
                  type="submit"
                  className="btn-secondary"
                  style={{ marginTop: "10px" }}
                  disabled={resyncing || verifying || verifyingStored || !resyncFile}
                >
                  <RefreshCw size={15} className={resyncing ? "btn-spinner" : ""} />
                  <span>{resyncing ? "Verifying & Uploading Binary..." : "Verify & Re-Sync Stored Binary"}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Column 2: Forensic Metadata Specification */}
          <div className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <FileText size={18} className="text-emerald" />
                <h2>Forensic Metadata Specification</h2>
              </div>
              <span className="badge badge-open">RECORD</span>
            </div>

            <div className="panel-body">
              <div className="metadata-property-list">
                <div className="meta-prop-row">
                  <span className="prop-name">Evidence UUID</span>
                  <span className="prop-val font-mono">{evidence.id}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Associated Case</span>
                  <span className="prop-val">
                    {caseRecord ? (
                      <Link to={`/cases/${caseRecord.id}`} className="text-cyan" style={{ fontWeight: 600 }}>
                        {caseRecord.case_number} &mdash; {caseRecord.title}
                      </Link>
                    ) : (
                      "N/A"
                    )}
                  </span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Original Filename</span>
                  <span className="prop-val" style={{ fontWeight: 700 }}>{evidence.file_name}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">File Size</span>
                  <span className="prop-val">
                    {formatBytes(evidence.file_size)} ({evidence.file_size?.toLocaleString()} bytes)
                  </span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">MIME File Type</span>
                  <span className="prop-val font-mono">{evidence.file_type || "application/octet-stream"}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Evidence Category</span>
                  <span className="prop-val">{evidence.category || "Digital Document"}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Acquisition Source</span>
                  <span className="prop-val">{evidence.source || "Direct Upload"}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Secured Timestamp</span>
                  <span className="prop-val">{formatDate(evidence.created_at)}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Securing Officer</span>
                  <span className="prop-val">{evidence.uploader_email || "investigator@echoshield.io"}</span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Storage Status</span>
                  <span className="prop-val">
                    <span className="badge badge-progress">{evidence.status || "SECURED"}</span>
                  </span>
                </div>
                <div className="meta-prop-row">
                  <span className="prop-name">Integrity Status</span>
                  <span className="prop-val">
                    <span className={`badge ${isVerified ? "badge-emerald" : "badge-critical"}`}>
                      {isVerified ? "VERIFIED — TAMPER-FREE" : "INTEGRITY CHECK FAILED"}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Chain of Custody & Evidence Audit Activity Trail */}
        <div className="panel-card" style={{ marginTop: "24px" }}>
          <div className="panel-header">
            <div className="panel-title-group">
              <History size={18} className="text-cyan" />
              <h2>Evidence Chain of Custody & Audit Activity Trail</h2>
            </div>
            <span className="badge badge-cyan">{auditLogs.length} Events</span>
          </div>

          <div className="panel-body">
            {auditLogs.length === 0 ? (
              <div className="empty-panel-state">
                <Lock size={36} className="empty-icon" />
                <p>No external custody events recorded yet for this artifact.</p>
              </div>
            ) : (
              <div className="timeline-events-list">
                {auditLogs.map((log) => {
                  const isPass = log.action === "EVIDENCE_INTEGRITY_VERIFIED" || log.action === "INTEGRITY_VERIFIED" || log.action === "EVIDENCE_UPLOADED";
                  const isFail = log.action === "EVIDENCE_INTEGRITY_FAILED" || log.action === "INTEGRITY_FAILED";
                  return (
                    <div key={log.id} className="timeline-event-item">
                      <div className="timeline-event-dot" />
                      <div className="timeline-event-body">
                        <div className="timeline-event-header">
                          <span className={`badge ${isFail ? "badge-critical" : isPass ? "badge-emerald" : "badge-cyan"}`}>
                            {log.action?.replace(/_/g, " ")}
                          </span>
                          <span className="timeline-event-time">{formatDate(log.created_at)}</span>
                        </div>
                        <p className="timeline-event-desc">{log.description}</p>
                        <div className="timeline-event-meta">
                          <span>Officer: {log.user_email || "System"}</span>
                          {log.metadata?.algorithm && <span>Standard: {log.metadata.algorithm}</span>}
                          {log.metadata?.calculated_hash && (
                            <span className="font-mono">Calculated Hash: {log.metadata.calculated_hash.substring(0, 16)}...</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* AI Advisory History for this Artifact */}
        <div className="panel-card" style={{ marginTop: "24px" }}>
          <div className="panel-header">
            <div className="panel-title-group">
              <Cpu size={18} className="text-cyan" />
              <h2>AI Advisory History for this Artifact</h2>
            </div>
            <span className="badge badge-cyan">{analysisJobs.length} Jobs</span>
          </div>

          <div className="panel-body">
            {analysisJobs.length === 0 ? (
              <div className="empty-panel-state">
                <p>No AI analysis jobs have been executed on this specific artifact yet.</p>
              </div>
            ) : (
              <div className="analysis-jobs-list">
                {analysisJobs.map((job) => (
                  <div key={job.id} className="analysis-job-card">
                    <div className="job-header">
                      <span className="job-type-pill">{job.analysis_type?.replace(/_/g, " ")}</span>
                      <span className="badge badge-emerald">{job.status}</span>
                    </div>
                    <p className="job-summary-text">{job.result?.summary}</p>
                    <div className="job-meta-footer">
                      <span>Model: {job.model}</span>
                      <span>Executed: {formatDate(job.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
