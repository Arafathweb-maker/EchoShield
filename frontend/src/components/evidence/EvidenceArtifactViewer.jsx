import { useState, useEffect } from "react";
import { getArtifactFromIndexedDB, isImageArtifact } from "../../utils/artifactStore";
import evidenceService from "../../services/evidenceService";
import { formatBytes } from "../../utils/crypto";
import {
  Eye,
  ExternalLink,
  Download,
  Image as ImageIcon,
  FileText,
  AlertTriangle,
  Maximize2,
  X,
  ShieldCheck,
} from "lucide-react";

export default function EvidenceArtifactViewer({
  evidence,
  maxHeight = "360px",
  compact = false,
}) {
  const [imgSrc, setImgSrc] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const isImage = isImageArtifact(evidence);

  useEffect(() => {
    let active = true;

    async function resolveImage() {
      if (!evidence) {
        if (active) setLoading(false);
        return;
      }

      if (!isImage) {
        if (active) setLoading(false);
        return;
      }

      setLoading(true);
      setLoadFailed(false);

      try {
        const resolvedUrl = await evidenceService.getEvidenceFileUrl(evidence);
        if (active && resolvedUrl) {
          setImgSrc(resolvedUrl);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn("Evidence image retrieval notice:", err.message);
      }

      // Check IndexedDB fallback
      if (evidence.id) {
        try {
          const idbUrl = await getArtifactFromIndexedDB(evidence.id);
          if (active && idbUrl) {
            setImgSrc(idbUrl);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.warn("IndexedDB fallback lookup notice:", e);
        }
      }

      if (active) {
        setLoading(false);
        setLoadFailed(true);
      }
    }

    resolveImage();

    return () => {
      active = false;
    };
  }, [evidence, isImage]);

  if (!evidence) {
    return null;
  }

  // Non-image file representation
  if (!isImage) {
    if (compact) return null;
    return (
      <div className="form-group" style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
          <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "6px", margin: 0 }}>
            <FileText size={15} className="text-cyan" />
            <span>Digital Evidence Document</span>
          </label>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "4px 10px", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
            onClick={() => evidenceService.downloadEvidenceFile(evidence)}
            title="Download original artifact"
          >
            <Download size={12} />
            <span>Download File</span>
          </button>
        </div>

        <div
          style={{
            padding: "24px",
            background: "#03060d",
            border: "1px solid var(--border-medium)",
            borderRadius: "var(--radius-md)",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
          }}
        >
          <FileText size={44} className="text-cyan" style={{ opacity: 0.85 }} />
          <div>
            <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem" }}>{evidence.file_name}</div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
              {formatBytes(evidence.file_size)} &bull; {evidence.file_type || "application/octet-stream"} &bull; {evidence.category || "Document"}
            </div>
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--accent-emerald)", display: "flex", alignItems: "center", gap: "4px" }}>
            <ShieldCheck size={13} />
            <span>SHA-256 Fingerprinted: {evidence.hash?.substring(0, 16)}...</span>
          </div>
        </div>
      </div>
    );
  }

  const handleImageError = async () => {
    // Attempt recovery from IndexedDB
    if (evidence?.id) {
      const fromDB = await getArtifactFromIndexedDB(evidence.id);
      if (fromDB && fromDB !== imgSrc) {
        setImgSrc(fromDB);
        return;
      }
    }
    setLoadFailed(true);
  };

  const handleDownload = () => {
    evidenceService.downloadEvidenceFile(evidence);
  };

  const handleFullView = () => {
    if (imgSrc) {
      setLightboxOpen(true);
    }
  };

  if (compact) {
    if (loadFailed || !imgSrc) return null;
    return (
      <div
        style={{
          margin: "10px 0 12px 0",
          borderRadius: "var(--radius-md)",
          overflow: "hidden",
          height: "160px",
          background: "rgba(4, 7, 15, 0.95)",
          border: "1px solid var(--border-medium)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          cursor: "pointer",
        }}
        onClick={handleFullView}
        title="Click to inspect artifact"
      >
        <img
          src={imgSrc}
          alt={evidence.file_name || "Evidence artifact"}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          onError={handleImageError}
        />
      </div>
    );
  }

  return (
    <>
      <div className="form-group" style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
          <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "6px", margin: 0 }}>
            <Eye size={15} className="text-cyan" />
            <span>Visual Evidence Artifact</span>
          </label>
          {imgSrc && !loadFailed && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: "4px 8px", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                onClick={handleFullView}
                title="Inspect in full resolution modal"
              >
                <Maximize2 size={12} />
                <span>Full View</span>
              </button>
              <a
                href={imgSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
                style={{ padding: "4px 8px", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                title="Open in new browser tab"
              >
                <ExternalLink size={12} />
                <span>New Tab</span>
              </a>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: "4px 8px", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                onClick={handleDownload}
                title="Download original evidence artifact"
              >
                <Download size={12} />
                <span>Download</span>
              </button>
            </div>
          )}
        </div>

        <div
          style={{
            padding: "12px",
            background: "#03060d",
            border: "1px solid var(--border-medium)",
            borderRadius: "var(--radius-md)",
            textAlign: "center",
            maxHeight,
            minHeight: "200px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", color: "var(--text-muted)", padding: "20px" }}>
              <div className="auth-spinner" style={{ width: "22px", height: "22px" }} />
              <span style={{ fontSize: "0.8rem" }}>Loading artifact visual buffer from storage...</span>
            </div>
          ) : loadFailed || !imgSrc ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", color: "var(--text-muted)", padding: "24px" }}>
              <AlertTriangle size={36} className="text-amber" style={{ opacity: 0.85 }} />
              <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--text-primary)" }}>
                Unable to load evidence preview
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                {evidence.file_name} ({formatBytes(evidence.file_size)})
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--accent-emerald)", marginTop: "4px" }}>
                SHA-256 Master Fingerprint: {evidence.hash?.substring(0, 20)}...
              </div>
              <button
                type="button"
                className="btn-secondary"
                style={{ marginTop: "10px", padding: "6px 12px", fontSize: "0.8rem" }}
                onClick={handleDownload}
              >
                <Download size={13} />
                <span>Download Original Artifact</span>
              </button>
            </div>
          ) : (
            <img
              src={imgSrc}
              alt={evidence.file_name || "Visual evidence artifact"}
              style={{
                maxWidth: "100%",
                maxHeight: `calc(${maxHeight} - 24px)`,
                objectFit: "contain",
                borderRadius: "var(--radius-sm)",
                cursor: "zoom-in",
              }}
              onClick={handleFullView}
              onError={handleImageError}
            />
          )}
        </div>
      </div>

      {/* Full-Resolution Lightbox Modal */}
      {lightboxOpen && imgSrc && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 9999, background: "rgba(0, 0, 0, 0.88)", backdropFilter: "blur(6px)" }}
          onClick={() => setLightboxOpen(false)}
        >
          <div
            style={{
              position: "relative",
              maxWidth: "92vw",
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                padding: "8px 12px",
                background: "rgba(10, 15, 29, 0.95)",
                border: "1px solid var(--border-medium)",
                borderRadius: "var(--radius-md) var(--radius-md) 0 0",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-primary)", fontSize: "0.85rem", fontWeight: 600 }}>
                <Eye size={14} className="text-cyan" />
                <span>{evidence.file_name} &mdash; Forensic Visual Inspection</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                  onClick={handleDownload}
                >
                  <Download size={12} />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setLightboxOpen(false)}
                  style={{ padding: "4px 8px" }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div
              style={{
                background: "#020409",
                border: "1px solid var(--border-medium)",
                borderTop: "none",
                borderRadius: "0 0 var(--radius-md) var(--radius-md)",
                padding: "16px",
                maxWidth: "100%",
                maxHeight: "calc(92vh - 60px)",
                overflow: "auto",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <img
                src={imgSrc}
                alt={evidence.file_name}
                style={{ maxWidth: "100%", maxHeight: "calc(92vh - 100px)", objectFit: "contain" }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
