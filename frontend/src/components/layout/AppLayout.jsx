import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import notificationService from "../../services/notificationService";
import {
  ShieldCheck,
  LayoutDashboard,
  Briefcase,
  FileCheck,
  Search,
  User,
  Settings,
  ShieldAlert,
  LogOut,
  Bell,
  Menu,
  X,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";

export default function AppLayout({ children }) {
  const { user, profile, userRole, isAdmin, logout } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const list = notificationService.getNotifications();
    setNotifications(list);
    setUnreadCount(list.filter((n) => !n.read).length);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Security session closed");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error.message || "Failed to sign out");
    }
  };

  const markAllRead = () => {
    const updated = notificationService.markAllAsRead();
    setNotifications(updated);
    setUnreadCount(0);
  };

  const navItems = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Cases & Incidents", path: "/cases", icon: Briefcase },
    { label: "Evidence Vault", path: "/evidence", icon: FileCheck },
    { label: "Global Search", path: "/search", icon: Search },
    { label: "Investigator Profile", path: "/profile", icon: User },
    { label: "Settings", path: "/settings", icon: Settings },
  ];

  if (isAdmin) {
    navItems.push({ label: "Admin Console", path: "/admin", icon: ShieldAlert });
  }

  const isActive = (path) => {
    if (path === "/dashboard") {
      return location.pathname === "/dashboard" || location.pathname === "/user/dashboard" || location.pathname === "/user-dashboard";
    }
    return location.pathname.startsWith(path);
  };

  const getNotifIcon = (type) => {
    switch (type) {
      case "SUCCESS":
        return <CheckCircle2 size={16} className="text-emerald" />;
      case "WARNING":
        return <AlertTriangle size={16} className="text-amber" />;
      default:
        return <Info size={16} className="text-cyan" />;
    }
  };

  return (
    <div className="app-shell">
      {/* Sidebar Desktop */}
      <aside className={`app-sidebar ${mobileOpen ? "sidebar-mobile-open" : ""}`}>
        <div className="sidebar-brand-header">
          <div className="brand-logo-glow">
            <ShieldCheck size={26} />
          </div>
          <div className="brand-text-block">
            <span className="sidebar-brand-title">ECHOSHIELD</span>
            <span className="sidebar-brand-sub">Forensics Hub</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-clearance-card">
          <div className="clearance-badge-row">
            <span className="clearance-label">CLEARANCE LEVEL</span>
            <span className={`badge ${isAdmin ? "badge-admin" : "badge-user"}`}>{userRole}</span>
          </div>
          <div className="clearance-user-email">{user?.email}</div>
        </div>

        <nav className="sidebar-nav">
          <span className="nav-section-title">COMMAND CENTER</span>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-link ${active ? "nav-link-active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={18} className="nav-icon" />
                <span>{item.label}</span>
                {active && <ChevronRight size={14} className="nav-active-arrow" />}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Sign Out Terminal</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="app-main-wrapper">
        <header className="app-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-menu-toggle"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
            >
              <Menu size={20} />
            </button>

            <div className="topbar-breadcrumbs">
              <span className="breadcrumb-root">EchoShield</span>
              <span className="breadcrumb-sep">/</span>
              <span className="breadcrumb-current">
                {location.pathname === "/dashboard" || location.pathname === "/user/dashboard"
                  ? "Dashboard"
                  : location.pathname.split("/")[1]?.toUpperCase() || "Terminal"}
              </span>
            </div>
          </div>

          <div className="topbar-right">
            {/* Notifications Menu */}
            <div className="notif-dropdown-wrapper">
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="notif-count-pill">{unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="notif-menu-popover">
                  <div className="notif-popover-header">
                    <span className="notif-header-title">System Alerts</span>
                    {unreadCount > 0 && (
                      <button type="button" className="btn-text-action" onClick={markAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="notif-list-container">
                    {notifications.length === 0 ? (
                      <div className="notif-empty-state">No alerts in queue</div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className={`notif-item ${!n.read ? "notif-item-unread" : ""}`}>
                          <div className="notif-item-icon">{getNotifIcon(n.type)}</div>
                          <div className="notif-item-content">
                            <div className="notif-item-title">{n.title}</div>
                            <div className="notif-item-msg">{n.message}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="topbar-user-profile-badge">
              <div className="topbar-user-avatar">
                <User size={16} />
              </div>
              <span className="topbar-user-name">
                {profile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Investigator"}
              </span>
            </div>
          </div>
        </header>

        <main className="app-content-body">{children}</main>
      </div>

      {mobileOpen && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
