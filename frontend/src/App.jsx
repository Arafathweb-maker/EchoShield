import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

// Public Pages
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Unauthorized from "./pages/auth/Unauthorized";

// Protected Core Pages
import Dashboard from "./pages/dashboard/Dashboard";
import UserDashboard from "./pages/user/UserDashboard";
import ReportIncidentPage from "./pages/user/ReportIncidentPage";
import CasesList from "./pages/cases/CasesList";
import CaseDetails from "./pages/cases/CaseDetails";
import EvidenceVault from "./pages/evidence/EvidenceVault";
import EvidenceDetails from "./pages/evidence/EvidenceDetails";
import SearchPage from "./pages/search/SearchPage";
import ProfilePage from "./pages/profile/ProfilePage";
import SettingsPage from "./pages/settings/SettingsPage";

// Admin Pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminAuditLogs from "./pages/admin/AdminAuditLogs";

// Route Guard
import ProtectedRoute from "./routes/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* User / Investigator Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRole="USER">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user/dashboard"
          element={
            <ProtectedRoute allowedRole="USER">
              <UserDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user-dashboard"
          element={<Navigate to="/dashboard" replace />}
        />
        <Route
          path="/report-incident"
          element={
            <ProtectedRoute allowedRole="USER">
              <ReportIncidentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/report"
          element={<Navigate to="/report-incident" replace />}
        />

        <Route
          path="/cases"
          element={
            <ProtectedRoute allowedRole="USER">
              <CasesList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cases/:caseId"
          element={
            <ProtectedRoute allowedRole="USER">
              <CaseDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/evidence"
          element={
            <ProtectedRoute allowedRole="USER">
              <EvidenceVault />
            </ProtectedRoute>
          }
        />
        <Route
          path="/evidence-vault"
          element={<Navigate to="/evidence" replace />}
        />
        <Route
          path="/evidence/:evidenceId"
          element={
            <ProtectedRoute allowedRole="USER">
              <EvidenceDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/search"
          element={
            <ProtectedRoute allowedRole="USER">
              <SearchPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRole="USER">
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute allowedRole="USER">
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        {/* Admin Protected Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminUsers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminAuditLogs />
            </ProtectedRoute>
          }
        />

        {/* Wildcard Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;