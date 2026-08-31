import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import auditService from "../../services/auditService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate } from "../../utils/crypto";
import {
  Activity,
  ArrowLeft,
  Search,
  ShieldAlert,
  Clock,
  Filter,
  Download,
} from "lucide-react";

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await auditService.getLogs({ limit: 200 });
      setLogs(data);
    } catch (err) {
      console.error("Failed to load audit logs", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    if (actionFilter !== "ALL" && l.action !== actionFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        l.description?.toLowerCase().includes(q) ||
        l.action?.toLowerCase().includes(q) ||
        l.user_email?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const downloadAuditJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filteredLogs, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `EchoShield_AuditLog_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <AppLayout>
      <div className="admin-page-container">
        <div className="back-nav-bar">
          <Link to="/admin" className="back-link">
            <ArrowLeft size={16} />
            <span>Return to Admin Console</span>
          </Link>
        </div>

        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Tamper-Evident System Audit Trail</h1>
            <p className="page-main-sub">
              Immutable chronological record of all user operations, logins, evidence access, and cryptographic verifications.
            </p>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={downloadAuditJSON}
          >
            <Download size={15} />
            <span>Export Audit Log (JSON)</span>
          </button>
        </div>

        <div className="filter-toolbar-card">
          <div className="input-with-icon search-input-wrap">
            <Search size={18} className="input-icon" />
            <input
              type="text"
              className="form-input"
              placeholder="Filter by action, user email, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-select-group">
            <Filter size={14} className="text-muted" />
            <select
              className="form-select-sm"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
            >
              <option value="ALL">All Actions</option>
              <option value="CASE_CREATED">Case Created</option>
              <option value="CASE_UPDATED">Case Updated</option>
              <option value="EVIDENCE_UPLOADED">Evidence Uploaded</option>
              <option value="AI_ANALYSIS_EXECUTED">AI Analysis</option>
              <option value="REPORT_GENERATED">Report Generated</option>
            </select>
          </div>
        </div>

        <div className="panel-card">
          <div className="panel-body">
            {loading ? (
              <div className="loading-state-card">
                <div className="auth-spinner" />
                <p>Loading audit ledger...</p>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="empty-panel-state">
                <Activity size={48} className="empty-icon" />
                <p>No audit entries matched your filters.</p>
              </div>
            ) : (
              <div className="audit-table-wrapper">
                <table className="audit-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Event Description</th>
                      <th>Operator</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((log) => (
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
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
