import { useState } from "react";
import { useToast } from "../../context/ToastContext";
import AppLayout from "../../components/layout/AppLayout";
import {
  Settings,
  ShieldCheck,
  Bell,
  Lock,
  Database,
  Save,
  CheckCircle2,
} from "lucide-react";

export default function SettingsPage() {
  const { toast } = useToast();

  const [settings, setSettings] = useState({
    emailAlerts: true,
    hashVerificationOnUpload: true,
    autoAuditLogging: true,
    sessionTimeoutMins: "60",
    defaultHashAlgorithm: "SHA-256",
  });

  const handleSave = (e) => {
    e.preventDefault();
    toast.success("Security and platform preferences saved.");
  };

  return (
    <AppLayout>
      <div className="settings-page-container">
        <div className="page-header-row">
          <div>
            <h1 className="page-main-title">Platform Security & Settings</h1>
            <p className="page-main-sub">
              Configure cryptographic policies, audit automation, and terminal preferences.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="settings-form-grid">
          {/* Security & Cryptography Policy */}
          <div className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <ShieldCheck size={18} className="text-cyan" />
                <h2>Cryptographic & Evidence Policy</h2>
              </div>
            </div>

            <div className="panel-body settings-options-list">
              <div className="setting-item-toggle">
                <div>
                  <h4 className="setting-title">Automated SHA-256 Hashing on Upload</h4>
                  <p className="setting-desc">
                    Immediately compute cryptographic hash using Web Crypto API upon file intake.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.hashVerificationOnUpload}
                  onChange={(e) => setSettings({ ...settings, hashVerificationOnUpload: e.target.checked })}
                />
              </div>

              <div className="setting-item-toggle">
                <div>
                  <h4 className="setting-title">Immutable Audit Trail Recording</h4>
                  <p className="setting-desc">
                    Record all case views, evidence downloads, and timeline additions into tamper-evident logs.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoAuditLogging}
                  onChange={(e) => setSettings({ ...settings, autoAuditLogging: e.target.checked })}
                />
              </div>

              <div className="form-group" style={{ marginTop: "12px" }}>
                <label className="form-label">Primary Hash Algorithm</label>
                <select
                  className="form-input"
                  value={settings.defaultHashAlgorithm}
                  onChange={(e) => setSettings({ ...settings, defaultHashAlgorithm: e.target.value })}
                >
                  <option value="SHA-256">SHA-256 (NIST FIPS 180-4 Recommended)</option>
                  <option value="SHA-512">SHA-512 (Extended Digest)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Notifications & Sessions */}
          <div className="panel-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <Bell size={18} className="text-emerald" />
                <h2>Alerts & Session Management</h2>
              </div>
            </div>

            <div className="panel-body settings-options-list">
              <div className="setting-item-toggle">
                <div>
                  <h4 className="setting-title">Investigation Alerts</h4>
                  <p className="setting-desc">
                    Receive in-app notifications when new evidence is assigned or AI jobs complete.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.emailAlerts}
                  onChange={(e) => setSettings({ ...settings, emailAlerts: e.target.checked })}
                />
              </div>

              <div className="form-group" style={{ marginTop: "12px" }}>
                <label className="form-label">Session Idle Inactivity Timeout</label>
                <select
                  className="form-input"
                  value={settings.sessionTimeoutMins}
                  onChange={(e) => setSettings({ ...settings, sessionTimeoutMins: e.target.value })}
                >
                  <option value="15">15 Minutes</option>
                  <option value="30">30 Minutes</option>
                  <option value="60">60 Minutes</option>
                  <option value="240">4 Hours</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ gridColumn: "1 / -1", marginTop: "8px" }}>
            <button type="submit" className="btn-primary">
              <Save size={16} />
              <span>Save System Settings</span>
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
