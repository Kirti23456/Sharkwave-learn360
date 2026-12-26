
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Mail, Lock, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const Login = () => {
  const { login, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const result = await login(email, password);

    if (result.success) {
      navigate("/dashboard");
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="login-page">
      <div className="login-brand">
        <img
          src="/sharkwave-logo.png"
          alt="Sharkwave"
          className="login-logo"
        />

        <h1>Learning begins with possibilities.</h1>

        <p>
          Empowering Educators. Enriching Learners.
          Transforming Education.
        </p>

        <div className="brand-decoration">✦</div>
      </div>

      <div className="login-form-side">
        <div className="login-card">
          <div className="mobile-logo">
            <img src="/sharkwave-logo.png" alt="Sharkwave" />
          </div>

          <span className="eyebrow">WELCOME TO LEARN360</span>
          <h2>Welcome back!</h2>
          <p className="login-subtitle">
            Sign in to continue your learning journey.
          </p>

          <form onSubmit={handleSubmit}>
            <label>Email address</label>

            <div className="input-wrapper">
              <Mail size={19} />
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label>Password</label>

            <div className="input-wrapper">
              <Lock size={19} />
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && <div className="login-error">{error}</div>}

            <button
              type="submit"
              className="login-button"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="login-footer">
            Secure access to your school's learning workspace.
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
