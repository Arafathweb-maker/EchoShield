import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute({ children, allowedRole }) {
  const { user, userRole, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-loading-screen">
        <div className="auth-spinner" />
        <p className="auth-loading-text">Verifying security credentials...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRole) {
    const targetRole = String(allowedRole).toUpperCase();

    // Clearance check:
    // ADMIN can access USER, INVESTIGATOR, and ADMIN routes
    // INVESTIGATOR can access USER and INVESTIGATOR routes
    // USER can only access USER routes
    let hasPermission = false;
    if (targetRole === "ADMIN") {
      hasPermission = isAdmin;
    } else if (targetRole === "INVESTIGATOR") {
      hasPermission = ["INVESTIGATOR", "ADMIN"].includes(userRole);
    } else if (targetRole === "USER") {
      hasPermission = ["USER", "INVESTIGATOR", "ADMIN", "AUTHENTICATED"].includes(userRole) || Boolean(user);
    } else {
      hasPermission = userRole === targetRole;
    }

    if (!hasPermission) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children;
}

export default ProtectedRoute;