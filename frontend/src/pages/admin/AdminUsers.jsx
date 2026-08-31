import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import profileService from "../../services/profileService";
import AppLayout from "../../components/layout/AppLayout";
import {
  Users,
  ShieldCheck,
  ShieldAlert,
  ArrowLeft,
  UserCheck,
  UserX,
  Mail,
  Lock,
  Calendar,
  Loader2,
} from "lucide-react";

export default function AdminUsers() {
  const { user, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [userList, setUserList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const profiles = await profileService.getAllProfiles();
      if (profiles && profiles.length > 0) {
        setUserList(profiles);
      } else {
        // Fallback with current user
        setUserList([
          {
            id: user?.id || "admin_usr_01",
            email: user?.email || "admin@echoshield.io",
            full_name: user?.user_metadata?.full_name || "Lead Administrator",
            role: "ADMIN",
            department: "Digital Forensics Unit (DFU)",
            status: "ACTIVE",
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error("Failed to load users", err);
      toast.error("Failed to load user directory");
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await profileService.adminUpdateRole(userId, newRole);
      const updated = userList.map((u) => {
        if (u.id === userId) {
          return { ...u, role: newRole };
        }
        return u;
      });
      setUserList(updated);
      toast.success(`User clearance role updated to ${newRole}`);
      if (userId === user?.id) {
        await refreshProfile();
      }
    } catch (err) {
      toast.error(err.message || "Failed to update clearance role");
    }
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
            <h1 className="page-main-title">User & Clearance Governance</h1>
            <p className="page-main-sub">
              Manage system operators, assign investigator privileges, and enforce role-based access control.
            </p>
          </div>
        </div>

        <div className="panel-card">
          <div className="panel-header">
            <div className="panel-title-group">
              <Users size={18} className="text-amber" />
              <h2>Active System Directory ({userList.length})</h2>
            </div>
          </div>

          <div className="panel-body">
            {loading ? (
              <div className="loading-state-card">
                <div className="auth-spinner" />
                <p>Loading operator directory...</p>
              </div>
            ) : userList.length === 0 ? (
              <div className="empty-panel-state">
                <Users size={48} className="empty-icon" />
                <p>No user profiles found.</p>
              </div>
            ) : (
              <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Operator Name</th>
                    <th>Email Address</th>
                    <th>Department</th>
                    <th>Assigned Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {userList.map((u) => (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>{u.full_name}</td>
                      <td className="audit-user-cell">{u.email}</td>
                      <td>{u.department}</td>
                      <td>
                        <span className={`badge ${u.role === "ADMIN" ? "badge-admin" : "badge-user"}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-emerald">ACTIVE</span>
                      </td>
                      <td>
                        <select
                          className="form-select-sm"
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        >
                          <option value="USER">USER</option>
                          <option value="INVESTIGATOR">INVESTIGATOR</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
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
