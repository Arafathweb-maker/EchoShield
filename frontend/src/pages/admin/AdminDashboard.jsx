import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import caseService from "../../services/caseService";
import evidenceService from "../../services/evidenceService";
import auditService from "../../services/auditService";
import profileService from "../../services/profileService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate } from "../../utils/crypto";
import {
  ShieldAlert,
  Users,
  Briefcase,
  Activity,
  FileCheck,
  ChevronRight,
  Lock,
  Clock,
  CheckCircle2,
} from "lucide-react";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 1,
    activeCases: 0,
    totalEvidence: 0,
    auditCount: 0,
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAdminData() {
      setLoading(true);
      try {
        const [caseStats, evStats, logs, profiles] = await Promise.all([
          caseService.getCaseStats(),
          evidenceService.getEvidenceStats(),
          auditService.getLogs({ limit: 8 }),
          profileService.getAllProfiles(),
        ]);

        setStats({
          totalUsers: profiles.length > 0 ? profiles.length : 1,
          activeCases: caseStats.open + caseStats.in_progress,
          totalEvidence: evStats.total,
          auditCount: logs.length,
        });

        setRecentLogs(logs);
      } catch (err) {
        console.error("Admin data load error", err);
      } finally {
        setLoading(false);
      }
    }

    loadAdminData();
  }, []);

  return (
    <AppLayout>
      <div className="admin-page-container">
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">
              <span className="text-amber">ADMIN</span> &bull; Security Administration Console
            </h1>
            <p className="page-main-sub">
              System governance, user clearance management, and tamper-evident audit oversight.
            </p>
          </div>

          <div className="admin-status-pill">
            <Lock size={14} />
            <span>Elevated Privileges Active</span>
          </div>
        </div>

        {/* Admin Metrics */}
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">REGISTERED USERS</span>
              <Users size={18} className="text-amber" />
            </div>
            <div className="metric-number">{stats.totalUsers}</div>
            <div className="metric-sub">Investigators & Admins</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">ACTIVE CASES</span>
              <Briefcase size={18} className="text-cyan" />
            </div>
            <div className="metric-number">{stats.activeCases}</div>
            <div className="metric-sub">Under Investigation</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">STORED ARTIFACTS</span>
              <FileCheck size={18} className="text-emerald" />
            </div>
            <div className="metric-number">{stats.totalEvidence}</div>
            <div className="metric-sub">Cryptographically Secured</div>
          </div>

          <div className="metric-card">
            <div className="metric-header">
              <span className="metric-label">SYSTEM AUDIT ENTRIES</span>
              <Activity size={18} className="text-muted" />
            </div>
            <div className="metric-number">{stats.auditCount}</div>
            <div className="metric-sub">Tamper-Evident Records</div>
          </div>
        </div>

        {/* Quick Admin Navigation Panels */}
        <div className="admin-shortcuts-grid">
          <Link to="/admin/users" className="admin-shortcut-card">
            <div className="shortcut-icon-wrap shortcut-users">
              <Users size={24} />
            </div>
            <div className="shortcut-info">
              <h3>User & Clearance Management</h3>
              <p>Assign investigator roles, grant admin clearance, and inspect user statuses.</p>
            </div>
            <ChevronRight size={18} className="shortcut-arrow" />
          </Link>

          <Link to="/admin/audit-logs" className="admin-shortcut-card">
            <div className="shortcut-icon-wrap shortcut-audit">
              <Activity size={24} />
            </div>
            <div className="shortcut-info">
              <h3>Global Audit Trail</h3>
              <p>Review comprehensive system-wide chain-of-custody and user access logs.</p>
            </div>
            <ChevronRight size={18} className="shortcut-arrow" />
          </Link>
        </div>

        {/* Recent System Activity */}
        <div className="panel-card" style={{ marginTop: "24px" }}>
          <div className="panel-header">
            <div className="panel-title-group">
              <Activity size={18} className="text-amber" />
              <h2>System-Wide Access & Execution Stream</h2>
            </div>
            <Link to="/admin/audit-logs" className="panel-link">
              <span>Full Audit Trail</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          <div className="panel-body">
            {recentLogs.length === 0 ? (
              <div className="empty-panel-state">
                <p>No system logs recorded yet.</p>
              </div>
            ) : (
              <div className="audit-table-wrapper">
                <table className="audit-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Description</th>
                      <th>User</th>
                      <th>Clearance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLogs.map((log) => (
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