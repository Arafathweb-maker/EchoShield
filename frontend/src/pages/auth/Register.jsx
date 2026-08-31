import { useState } from "react";
import { Link } from "react-router-dom";
import authService from "../../services/authService";
import { useToast } from "../../context/ToastContext";
import { ShieldCheck, User, Mail, Phone, Lock, UserPlus, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";

function Register() {
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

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
    setErrorMessage("");

    if (formData.password.length < 6) {
      const msg = "Password must be at least 6 characters long.";
      setErrorMessage(msg);
      toast.warning(msg);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      const msg = "Passwords do not match.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);

    try {
      await authService.register({
        email: formData.email.trim(),
        password: formData.password,
        options: {
          data: {
            full_name: formData.name.trim(),
            name: formData.name.trim(),
            phone: formData.phone.trim(),
          },
        },
      });

      setIsSuccess(true);
      toast.success("Account initialized. Verification link dispatched.");
    } catch (error) {
      console.error("Registration failed:", error.message);
      const userMessage = error.message || "Failed to create account. Please try again.";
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
          <h1 className="auth-title">EchoShield Registry</h1>
          <p className="auth-subtitle">Create your personal safety & investigation account</p>
        </div>

        {isSuccess ? (
          <div className="auth-success-box">
            <CheckCircle2 size={48} className="success-icon" />
            <h3>Registration Initiated</h3>
            <p>
              A verification link has been dispatched to <strong>{formData.email}</strong>. Please check your inbox and verify your email to access the evidence vault.
            </p>
            <div className="auth-actions-group" style={{ marginTop: "24px" }}>
              <Link to="/login" className="btn-primary">
                Proceed to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            {errorMessage && (
              <div className="form-error-banner" role="alert">
                <ShieldAlert size={16} className="text-rose" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="name" className="form-label">
                  Investigator Full Name
                </label>
                <div className="input-with-icon">
                  <User className="input-icon" size={18} />
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Jane Doe"
                    required
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="email" className="form-label">
                  Email Address
                </label>
                <div className="input-with-icon">
                  <Mail className="input-icon" size={18} />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="jane.doe@example.com"
                    autoComplete="email"
                    required
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="phone" className="form-label">
                  Contact Phone Number
                </label>
                <div className="input-with-icon">
                  <Phone className="input-icon" size={18} />
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+1 (555) 019-2834"
                    autoComplete="tel"
                    required
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password" className="form-label">
                  Security Access Key (Min 6 chars)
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
                    autoComplete="new-password"
                    required
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword" className="form-label">
                  Confirm Access Key
                </label>
                <div className="input-with-icon">
                  <Lock className="input-icon" size={18} />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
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
                    <span>Registering Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={18} />
                    <span>Register Security Account</span>
                  </>
                )}
              </button>
            </form>

            <div className="auth-footer">
              <p>
                Already registered?{" "}
                <Link to="/login" className="auth-link">
                  Sign in
                </Link>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Register;