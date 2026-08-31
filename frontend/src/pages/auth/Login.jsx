import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import authService from "../../services/authService";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ShieldCheck, Mail, Lock, LogIn, Loader2, KeyRound, ShieldAlert } from "lucide-react";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login } = useAuth();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const destination = location.state?.from?.pathname || "/dashboard";

  // Auto-redirect if user already has an active session
  useEffect(() => {
    if (user) {
      navigate(destination, { replace: true });
    }
  }, [user, navigate, destination]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
    if (errorMessage) setErrorMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const authData = await authService.login({
        email: formData.email,
        password: formData.password,
      });

      if (authData?.user) {
        await login(authData.user);
      }

      toast.success("Authentication confirmed. Access granted to EchoShield Terminal.");
      navigate(destination, { replace: true });
    } catch (error) {
      console.error("Login failed:", error.message);
      const userMessage = error.message || "Invalid credentials or unverified account.";
      setErrorMessage(userMessage);
      toast.error(userMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-brand-logo">
            <ShieldCheck size={32} />
          </div>
          <h1 className="auth-title">EchoShield</h1>
          <p className="auth-subtitle">AI-Powered Digital Evidence & Incident Management</p>
          <div style={{ marginTop: "10px", display: "flex", justifyContent: "center" }}>
            <span className="badge badge-open">
              <KeyRound size={12} />
              <span>SECURE ACCESS PORTAL</span>
            </span>
          </div>
        </div>

        {errorMessage && (
          <div className="form-error-banner" role="alert">
            <ShieldAlert size={16} className="text-rose" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Investigator / Operator Email
            </label>
            <div className="input-with-icon">
              <Mail className="input-icon" size={18} />
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="investigator@agency.gov"
                autoComplete="email"
                required
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Security Access Key / Password
            </label>
            <div className="input-with-icon">
              <Lock className="input-icon" size={18} />
              <input
                id="password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••••••"
                autoComplete="current-password"
                required
                className="form-input"
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary btn-full"
            disabled={isSubmitting}
            style={{ marginTop: "8px" }}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="btn-spinner" size={18} />
                <span>Authenticating with Supabase...</span>
              </>
            ) : (
              <>
                <LogIn size={18} />
                <span>Sign In to Terminal</span>
              </>
            )}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Need an investigation account?{" "}
            <Link to="/register" className="auth-link">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;