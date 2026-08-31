import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";

function Unauthorized() {
  return (
    <div className="auth-page-container">
      <div className="auth-card auth-card-center">
        <div className="auth-icon-badge auth-icon-badge-danger">
          <ShieldAlert size={36} />
        </div>
        <h1 className="auth-title">403 - Access Denied</h1>
        <p className="auth-subtitle">
          Your current security clearance does not permit access to this module or resource.
        </p>

        <div className="auth-actions-group">
          <Link to="/user/dashboard" className="btn-primary">
            <ArrowLeft size={16} />
            <span>Return to Dashboard</span>
          </Link>
          <Link to="/login" className="btn-secondary">
            <span>Sign In with Another Account</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Unauthorized;