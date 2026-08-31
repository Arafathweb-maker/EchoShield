import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import profileService from "../../services/profileService";
import AppLayout from "../../components/layout/AppLayout";
import { formatDate } from "../../utils/crypto";
import {
  User,
  ShieldCheck,
  Mail,
  Phone,
  Building,
  Award,
  Save,
  CheckCircle2,
  Lock,
} from "lucide-react";

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    department: "",
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const p = await profileService.getProfile(user);
        setProfile(p);
        setFormData({
          full_name: p.full_name || "",
          phone: p.phone || "",
          department: p.department || "Cyber Incident Response Team (CIRT)",
        });
      } catch (err) {
        console.error("Profile load error", err);
      } finally {
        setLoading(false);
      }
    }
    if (user) load();
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await profileService.updateProfile(user, formData);
      setProfile(updated);
      await refreshProfile();
      toast.success("Investigator credentials updated successfully");
    } catch (err) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !profile) {
    return (
      <AppLayout>
        <div className="loading-state-card">
          <div className="auth-spinner" />
          <p>Verifying investigator credentials...</p>
        </div>
      </AppLayout>
    );
  }

  const rawRole = profile.role || "USER";
  const isAdmin = String(rawRole).toUpperCase() === "ADMIN";

  return (
    <AppLayout>
      <div className="profile-page-container">
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Investigator Profile & Clearance</h1>
            <p className="page-main-sub">
              Manage your personal security identifier, verified contact credentials, and unit assignment.
            </p>
          </div>
        </div>

        <div className="profile-layout-grid">
          {/* Identity Card */}
          <div className="panel-card identity-badge-card">
            <div className="identity-avatar-glow">
              <User size={48} />
            </div>

            <h2 className="identity-name">{profile.full_name}</h2>
            <div className="identity-role-badge">
              <span className={`badge ${isAdmin ? "badge-admin" : "badge-user"}`}>
                {String(rawRole).toUpperCase()} CLEARANCE
              </span>
            </div>

            <div className="identity-details-list">
              <div className="identity-row">
                <span className="id-label">Badge ID</span>
                <span className="id-val font-mono">{profile.badge_number}</span>
              </div>
              <div className="identity-row">
                <span className="id-label">Email</span>
                <span className="id-val">{profile.email}</span>
              </div>
              <div className="identity-row">
                <span className="id-label">Department</span>
                <span className="id-val">{profile.department}</span>
              </div>
              <div className="identity-row">
                <span className="id-label">Registered</span>
                <span className="id-val">{formatDate(profile.created_at)}</span>
              </div>
            </div>

            <div className="identity-verified-status">
              <ShieldCheck size={16} className="text-emerald" />
              <span>Identity Verified via Supabase Auth</span>
            </div>
          </div>

          {/* Edit Profile Form */}
          <div className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <ShieldCheck size={18} className="text-cyan" />
                <h2>Update Credentials</h2>
              </div>
            </div>

            <div className="panel-body">
              <form onSubmit={handleSave} className="profile-form">
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <div className="input-with-icon">
                    <User size={18} className="input-icon" />
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={formData.full_name}
                      onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Contact Phone Number</label>
                  <div className="input-with-icon">
                    <Phone size={18} className="input-icon" />
                    <input
                      type="tel"
                      className="form-input"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Assigned Department / CIRT Unit</label>
                  <div className="input-with-icon">
                    <Building size={18} className="input-icon" />
                    <input
                      type="text"
                      className="form-input"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Email Address (Managed by Supabase Auth)</label>
                  <div className="input-with-icon">
                    <Mail size={18} className="input-icon" />
                    <input
                      type="email"
                      disabled
                      className="form-input"
                      value={profile.email}
                      style={{ opacity: 0.7, cursor: "not-allowed" }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  style={{ alignSelf: "flex-start", marginTop: "12px" }}
                  disabled={saving}
                >
                  <Save size={16} />
                  <span>{saving ? "Saving Credentials..." : "Save Profile Details"}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
