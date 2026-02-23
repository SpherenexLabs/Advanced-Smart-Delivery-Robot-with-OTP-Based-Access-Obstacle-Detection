import React, { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import "../style.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");

  // Hardcoded admin credentials
  const ADMIN_EMAIL = "admin";
  const ADMIN_PASSWORD = "admin123";

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    
    // Check hardcoded admin credentials first
    if (email.trim() === ADMIN_EMAIL && pass === ADMIN_PASSWORD) {
      // Store a simple flag for hardcoded admin
      localStorage.setItem("isAdminLoggedIn", "true");
      window.location.href = "/";
      return;
    }
    
    // If not hardcoded admin, try Firebase authentication
    try {
      await signInWithEmailAndPassword(auth, email.trim(), pass);
      window.location.href = "/";
    } catch (error) {
      setErr("Invalid email or password");
    }
  };

  return (
    <div className="page center">
      <div className="card authCard">
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🤖</div>
          <div className="title" style={{ fontSize: 28, marginBottom: 8, color: 'var(--text-primary)' }}>
            Admin Login
          </div>
          <div className="sub">Smart Delivery Robot Dashboard</div>
        </div>

        <form onSubmit={onSubmit} className="form">
          <div>
            <label className="label">👤 Username / Email</label>
            <input 
              className="input" 
              placeholder="Enter admin or email"
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              autoComplete="username"
            />
          </div>

          <div>
            <label className="label">🔒 Password</label>
            <input
              className="input"
              type="password"
              placeholder="Enter your password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          {err ? (
            <div style={{ 
              textAlign: 'center', 
              padding: 14, 
              background: 'rgba(239, 68, 68, 0.1)',
              borderRadius: 12,
              border: '2px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--danger)',
              fontSize: 14,
              fontWeight: 600
            }}>
              ❌ {err}
            </div>
          ) : null}

          <button className="btn primary" type="submit" style={{ marginTop: 8, width: '100%', padding: 16, fontSize: 16 }}>
            🔐 Login to Dashboard
          </button>
        </form>

        <div style={{ 
          marginTop: 24, 
          padding: 18, 
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(16, 185, 129, 0.1) 100%)', 
          borderRadius: 14,
          border: '1px solid rgba(59, 130, 246, 0.2)',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 8 }}>
            💡 Demo Credentials
          </div>
          <div style={{ 
            fontSize: 15, 
            color: 'var(--text-primary)',
            fontFamily: 'monospace',
            padding: '10px',
            background: 'rgba(15, 23, 42, 0.3)',
            borderRadius: '8px',
            letterSpacing: '0.5px'
          }}>
            Username: <strong style={{ color: 'var(--accent)' }}>admin</strong> <br />
            Password: <strong style={{ color: 'var(--accent)' }}>admin123</strong>
          </div>
        </div>
      </div>
    </div>
  );
}