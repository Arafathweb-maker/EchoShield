import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import AppLayout from "../../components/layout/AppLayout";
import {
  ShieldCheck,
  FileText,
  AlertTriangle,
  UploadCloud,
  File,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  Lock,
  Save,
  Send,
  Info,
  Clock,
  Calendar,
  User,
  Mail,
  Phone,
  Layers,
  Sparkles,
  ExternalLink,
} from "lucide-react";

export default function ReportIncidentPage() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Current Date and Time defaults
  const now = new Date();
  const defaultDate = now.toISOString().split("T")[0];
  const defaultTime = now.toTimeString().split(" ")[0].substring(0, 5);

  // Form State
  const [formData, setFormData] = useState({
    // 1. Incident Information
    title: "",
    incidentType: "Phishing",
    severity: "Medium",
    incidentDate: defaultDate,
    incidentTime: defaultTime,

    // 2. Incident Details
    description: "",
    howItOccurred: "",
    impactDescription: "",

    // 3. Evidence Information
    evidenceType: "Screenshots & Images",
    evidenceDescription: "",

    // 4. Contact Information
    contactName: "",
    contactEmail: "",
    contactPhone: "",

    // 5. Confirmation
    confirmedAccurate: false,
  });

  // Attached files state (Mock files)
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);

  // Submission / Success State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [generatedRefId, setGeneratedRefId] = useState("");
  const [submittedSummary, setSubmittedSummary] = useState(null);

  // Pre-fill contact information from authenticated user profile
  useEffect(() => {
    const name =
      profile?.full_name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email?.split("@")[0] ||
      "";
    const email = user?.email || "";
    const phone = profile?.phone || user?.user_metadata?.phone || "";

    setFormData((prev) => ({
      ...prev,
      contactName: prev.contactName || name,
      contactEmail: prev.contactEmail || email,
      contactPhone: prev.contactPhone || phone,
    }));

    // Check for saved draft in localStorage
    try {
      const savedDraft = localStorage.getItem("echoshield_incident_draft");
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        // Only populate if form title is empty
        if (!formData.title && parsed.title) {
          setFormData((prev) => ({
            ...prev,
            ...parsed,
            contactEmail: email, // keep current email
          }));
          toast.info("Restored previously saved incident draft.");
        }
      }
    } catch {
      // Ignore storage parse error
    }
  }, [user, profile]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newEntries = files.map((file) => {
      const sizeKB = (file.size / 1024).toFixed(1);
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      const displaySize = file.size > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;

      return {
        id: "mock_file_" + Math.random().toString(36).substring(2, 9),
        name: file.name,
        size: displaySize,
        type: file.type || "application/octet-stream",
        rawFile: file,
      };
    });

    setAttachedFiles((prev) => [...prev, ...newEntries]);
    toast.success(`Attached ${files.length} evidence artifact${files.length > 1 ? "s" : ""}`);
    e.target.value = "";
  };

  const handleRemoveFile = (fileId) => {
    setAttachedFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      const newEntries = files.map((file) => {
        const sizeKB = (file.size / 1024).toFixed(1);
        const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
        const displaySize = file.size > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;

        return {
          id: "mock_file_" + Math.random().toString(36).substring(2, 9),
          name: file.name,
          size: displaySize,
          type: file.type || "application/octet-stream",
          rawFile: file,
        };
      });
      setAttachedFiles((prev) => [...prev, ...newEntries]);
      toast.success(`Attached ${files.length} evidence artifact${files.length > 1 ? "s" : ""}`);
    }
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem("echoshield_incident_draft", JSON.stringify(formData));
      toast.success("Incident draft saved locally on your device.");
    } catch {
      toast.error("Failed to save draft to local storage.");
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Validation
    if (!formData.title.trim()) {
      toast.error("Incident Title is required.");
      return;
    }
    if (!formData.description.trim()) {
      toast.error("Detailed Description is required.");
      return;
    }
    if (!formData.contactName.trim()) {
      toast.error("Contact Name is required.");
      return;
    }
    if (!formData.contactEmail.trim()) {
      toast.error("Contact Email is required.");
      return;
    }
    if (!formData.confirmedAccurate) {
      toast.error("Please confirm that the information provided is accurate.");
      return;
    }

    setIsSubmitting(true);

    // Simulate mock submission processing
    setTimeout(() => {
      setIsSubmitting(false);
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const refId = `ECH-2026-${randomSuffix}`;

      setGeneratedRefId(refId);
      setSubmittedSummary({
        title: formData.title,
        incidentType: formData.incidentType,
        severity: formData.severity,
        incidentDate: formData.incidentDate,
        filesCount: attachedFiles.length,
        submittedAt: new Date().toISOString(),
      });

      // Clear draft
      try {
        localStorage.removeItem("echoshield_incident_draft");
      } catch {
        // Ignore
      }

      setSuccessModalOpen(true);
      toast.success(`Incident report registered with reference ${refId}`);
    }, 600);
  };

  const handleResetForm = () => {
    setFormData({
      title: "",
      incidentType: "Phishing",
      severity: "Medium",
      incidentDate: defaultDate,
      incidentTime: defaultTime,
      description: "",
      howItOccurred: "",
      impactDescription: "",
      evidenceType: "Screenshots & Images",
      evidenceDescription: "",
      contactName: profile?.full_name || user?.user_metadata?.full_name || "",
      contactEmail: user?.email || "",
      contactPhone: profile?.phone || "",
      confirmedAccurate: false,
    });
    setAttachedFiles([]);
    setSuccessModalOpen(false);
  };

  return (
    <AppLayout>
      <div className="report-page-container">
        {/* Navigation Back Link */}
        <div className="back-nav-bar">
          <Link to="/dashboard" className="back-link">
            <ArrowLeft size={16} />
            <span>Return to Dashboard</span>
          </Link>
        </div>

        {/* Page Header */}
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Report a Cybersecurity Incident</h1>
            <p className="page-main-sub">
              Securely submit incident observations, digital evidence files, and impact assessments for forensic review.
            </p>
          </div>
        </div>

        {/* Informational Advisory Notice */}
        <div className="ai-notice-box" style={{ background: "rgba(0, 242, 254, 0.06)", border: "1px solid rgba(0, 242, 254, 0.25)" }}>
          <ShieldCheck size={20} className="text-cyan" style={{ flexShrink: 0 }} />
          <div>
            <strong>Forensic Evidence Handling Active:</strong> Submitted details are structured for immutable intake. All file artifacts will receive cryptographic SHA-256 fingerprint verification upon intake.
          </div>
        </div>

        <form onSubmit={handleSubmit} className="report-form-layout">
          {/* SECTION 1: INCIDENT INFORMATION */}
          <section className="form-section-card">
            <div className="form-section-header">
              <div className="form-section-icon">
                <AlertTriangle size={18} />
              </div>
              <div>
                <h2>1. Incident Information</h2>
                <p>Core classification and timestamp of the security occurrence</p>
              </div>
            </div>

            <div className="form-section-body">
              <div className="form-group">
                <label className="form-label">
                  Incident Title / Headline <span className="form-required-star">*</span>
                </label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="e.g., Targeted Executive Phishing Campaign via Corporate O365"
                  value={formData.title}
                  onChange={(e) => handleInputChange("title", e.target.value)}
                />
                <span className="form-helper-text">A concise summary title describing the security event.</span>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">
                    Incident Type <span className="form-required-star">*</span>
                  </label>
                  <select
                    className="form-input"
                    value={formData.incidentType}
                    onChange={(e) => handleInputChange("incidentType", e.target.value)}
                  >
                    <option value="Cybercrime">Cybercrime</option>
                    <option value="Phishing">Phishing</option>
                    <option value="Account Compromise">Account Compromise</option>
                    <option value="Malware">Malware</option>
                    <option value="Data Breach">Data Breach</option>
                    <option value="Online Fraud">Online Fraud</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Severity Level <span className="form-required-star">*</span>
                  </label>
                  <select
                    className="form-input"
                    value={formData.severity}
                    onChange={(e) => handleInputChange("severity", e.target.value)}
                  >
                    <option value="Low">Low (Informational / Minor)</option>
                    <option value="Medium">Medium (Suspicious / Potential Risk)</option>
                    <option value="High">High (Immediate Action Required)</option>
                    <option value="Critical">Critical (Active Breach / System Compromise)</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Incident Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={formData.incidentDate}
                    onChange={(e) => handleInputChange("incidentDate", e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Incident Time</label>
                  <input
                    type="time"
                    className="form-input"
                    value={formData.incidentTime}
                    onChange={(e) => handleInputChange("incidentTime", e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2: INCIDENT DETAILS */}
          <section className="form-section-card">
            <div className="form-section-header">
              <div className="form-section-icon">
                <FileText size={18} />
              </div>
              <div>
                <h2>2. Incident Details</h2>
                <p>Comprehensive description, attack vector, and estimated impact</p>
              </div>
            </div>

            <div className="form-section-body">
              <div className="form-group">
                <label className="form-label">
                  Detailed Description <span className="form-required-star">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  className="form-input form-textarea"
                  placeholder="Provide a comprehensive step-by-step account of what occurred, what was observed, and any anomalous system behavior..."
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">How the Incident Occurred</label>
                <textarea
                  rows={3}
                  className="form-input form-textarea"
                  placeholder="Describe the suspected root cause, entry vector, suspicious email subject, link clicked, or compromised credentials..."
                  value={formData.howItOccurred}
                  onChange={(e) => handleInputChange("howItOccurred", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Impact / Damage Description</label>
                <textarea
                  rows={3}
                  className="form-input form-textarea"
                  placeholder="Describe any financial loss, stolen credentials, leaked customer data, downtime, or affected endpoints..."
                  value={formData.impactDescription}
                  onChange={(e) => handleInputChange("impactDescription", e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* SECTION 3: EVIDENCE INFORMATION */}
          <section className="form-section-card">
            <div className="form-section-header">
              <div className="form-section-icon">
                <UploadCloud size={18} />
              </div>
              <div>
                <h2>3. Evidence Information</h2>
                <p>Attach screenshots, packet captures, email headers, or memory dumps</p>
              </div>
            </div>

            <div className="form-section-body">
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Evidence Type</label>
                  <select
                    className="form-input"
                    value={formData.evidenceType}
                    onChange={(e) => handleInputChange("evidenceType", e.target.value)}
                  >
                    <option value="Screenshots & Images">Screenshots & Images</option>
                    <option value="Email Headers / .EML / .MSG">Email Headers / .EML / .MSG</option>
                    <option value="System Logs & PCAP Files">System Logs & PCAP Files</option>
                    <option value="Malicious Links / URLs">Malicious Links / URLs</option>
                    <option value="Document / Archive / Memory Dump">Document / Archive / Memory Dump</option>
                    <option value="Other Digital Artifact">Other Digital Artifact</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Evidence Description</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Raw email source headers and quarantine sandbox logs"
                    value={formData.evidenceDescription}
                    onChange={(e) => handleInputChange("evidenceDescription", e.target.value)}
                  />
                </div>
              </div>

              {/* Drag & Drop File Upload Area */}
              <div className="form-group">
                <label className="form-label">Upload Evidence Files (Multiple Supported)</label>

                <div
                  className={`file-drop-zone ${dragActive ? "drag-active" : ""}`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById("evidence-file-input").click()}
                >
                  <UploadCloud size={36} className="text-cyan" />
                  <p>
                    Drag & drop files here, or <strong>browse local storage</strong>
                  </p>
                  <small>Supported: PNG, JPG, PDF, TXT, LOG, PCAP, EML, JSON, ZIP (Max 50MB per file)</small>
                  <input
                    id="evidence-file-input"
                    type="file"
                    multiple
                    style={{ display: "none" }}
                    onChange={handleFileSelect}
                  />
                </div>

                <span className="form-helper-text">
                  Note: In this frontend preview, attached files are cataloged locally. Remote storage upload will activate during production integration.
                </span>

                {/* Selected Files List */}
                {attachedFiles.length > 0 && (
                  <div className="file-items-list">
                    {attachedFiles.map((f) => (
                      <div key={f.id} className="file-item-pill">
                        <div className="file-item-left">
                          <File size={18} className="text-cyan" />
                          <div>
                            <div className="file-item-name">{f.name}</div>
                            <div className="file-item-meta">{f.size} &bull; Ready for SHA-256 Checksum</div>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="file-remove-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveFile(f.id);
                          }}
                          aria-label="Remove file"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 4: CONTACT INFORMATION */}
          <section className="form-section-card">
            <div className="form-section-header">
              <div className="form-section-icon">
                <User size={18} />
              </div>
              <div>
                <h2>4. Contact & Reporter Information</h2>
                <p>Pre-filled from your authenticated EchoShield profile</p>
              </div>
            </div>

            <div className="form-section-body">
              <div className="form-group">
                <label className="form-label">
                  Reporter Full Name <span className="form-required-star">*</span>
                </label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="Your full name"
                  value={formData.contactName}
                  onChange={(e) => handleInputChange("contactName", e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">
                    Email Address <span className="form-required-star">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    className="form-input"
                    placeholder="name@organization.com"
                    value={formData.contactEmail}
                    onChange={(e) => handleInputChange("contactEmail", e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="+1 (555) 019-2834"
                    value={formData.contactPhone}
                    onChange={(e) => handleInputChange("contactPhone", e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 5: REVIEW & SUBMIT */}
          <section className="form-section-card">
            <div className="form-section-header">
              <div className="form-section-icon">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <h2>5. Review & Authorization</h2>
                <p>Final confirmation before registering incident into the triage queue</p>
              </div>
            </div>

            <div className="form-section-body">
              <div className="review-confirm-box">
                <input
                  type="checkbox"
                  id="confirm-accurate-check"
                  className="review-checkbox"
                  checked={formData.confirmedAccurate}
                  onChange={(e) => handleInputChange("confirmedAccurate", e.target.checked)}
                />
                <label htmlFor="confirm-accurate-check" className="review-confirm-label">
                  <strong>I confirm that the information provided in this report is accurate</strong> to the best of my knowledge and authorized for forensic review, incident triage, and evidence chain of custody logging.
                </label>
              </div>
            </div>
          </section>

          {/* Form Actions Footer Bar */}
          <div className="form-actions-bar">
            <Link to="/dashboard" className="btn-secondary">
              Cancel
            </Link>

            <div className="form-actions-right">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleSaveDraft}
              >
                <Save size={16} />
                <span>Save as Draft</span>
              </button>

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <div className="auth-spinner" style={{ width: "16px", height: "16px" }} />
                    <span>Processing Intake...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Submit Incident Report</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* SUCCESS CONFIRMATION MODAL */}
        {successModalOpen && submittedSummary && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: "620px" }}>
              <div className="modal-header">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div className="badge badge-closed" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                    <CheckCircle2 size={14} />
                    <span>INTAKE REGISTERED</span>
                  </div>
                  <h3>Incident Report Confirmation</h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setSuccessModalOpen(false)}
                >
                  &times;
                </button>
              </div>

              <div className="modal-body" style={{ padding: "24px" }}>
                <div style={{ textAlign: "center", marginBottom: "20px" }}>
                  <div style={{ display: "inline-flex", padding: "14px", borderRadius: "50%", background: "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.35)", color: "var(--accent-emerald)", marginBottom: "12px" }}>
                    <ShieldCheck size={36} />
                  </div>
                  <h3 style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--text-primary)" }}>
                    Incident Reference Generated
                  </h3>
                  <div style={{ display: "inline-block", marginTop: "8px", padding: "6px 16px", background: "rgba(0, 242, 254, 0.1)", border: "1px solid rgba(0, 242, 254, 0.35)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-mono)", fontSize: "1.1rem", fontWeight: 700, color: "var(--accent-cyan)", letterSpacing: "0.08em" }}>
                    {generatedRefId}
                  </div>
                </div>

                <div className="ai-notice-box" style={{ marginBottom: "20px" }}>
                  <Info size={18} className="text-cyan" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: "0.8rem" }}>
                    <strong>Prototype Notice:</strong> This confirmation confirms your report has been formatted and simulated for digital triage. In full production, this dispatches alerts to the incident response team.
                  </span>
                </div>

                <div className="report-detail-grid">
                  <div className="report-detail-item">
                    <span className="report-detail-label">Incident Title</span>
                    <span className="report-detail-val">{submittedSummary.title}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Classification</span>
                    <span className="report-detail-val">{submittedSummary.incidentType}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Severity</span>
                    <span className="report-detail-val">{submittedSummary.severity}</span>
                  </div>

                  <div className="report-detail-item">
                    <span className="report-detail-label">Evidence Artifacts</span>
                    <span className="report-detail-val">{submittedSummary.filesCount} file(s) attached</span>
                  </div>
                </div>
              </div>

              <div className="modal-actions" style={{ padding: "16px 24px", borderTop: "1px solid var(--border-subtle)", justifyContent: "space-between" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleResetForm}
                >
                  Submit Another Report
                </button>

                <div style={{ display: "flex", gap: "10px" }}>
                  <Link to="/cases" className="btn-secondary">
                    View My Reports
                  </Link>
                  <Link to="/dashboard" className="btn-primary">
                    Return to Dashboard
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
