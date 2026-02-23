import React, { useEffect, useState, useRef } from "react";
import { onValue, query, limitToLast } from "firebase/database";
import { robotRef, createOtp, logEvent, expireOtp } from "../rtdb";

function gen4() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export default function OTPPanel({ robot }) {
  const [deliveryId, setDeliveryId] = useState("");
  const [latestOtps, setLatestOtps] = useState([]);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [countdown, setCountdown] = useState(30);
  const [isExpired, setIsExpired] = useState(false);
  const timerRef = useRef(null);
  const expireRef = useRef(null);

  useEffect(() => {
    const q = query(robotRef("otps"), limitToLast(10));
    const unsub = onValue(q, (snap) => {
      const v = snap.val() || {};
      const arr = Object.entries(v).map(([id, o]) => ({ id, ...o }));
      arr.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setLatestOtps(arr);
    });
    return () => {
      unsub();
      if (timerRef.current) clearInterval(timerRef.current);
      if (expireRef.current) clearTimeout(expireRef.current);
    };
  }, []);

  const onGenerate = async () => {
    try {
      const otp = gen4();
      const did = deliveryId.trim() || `DEL-${Date.now()}`;
      
      console.log("🔐 Generating OTP:", otp, "for delivery:", did);
      
      // Clear any existing timers
      if (timerRef.current) clearInterval(timerRef.current);
      if (expireRef.current) clearTimeout(expireRef.current);
      
      // Create OTP in Firebase (this pushes to Firebase OTP field)
      const result = await createOtp({ otp, deliveryId: did });
      console.log("✅ OTP created, showing modal...");
      
      // Show OTP in modal popup
      setGeneratedOtp(otp);
      setDeliveryId(did);
      setCountdown(30);
      setIsExpired(false);
      setShowOtpModal(true);
      
      console.log("📊 Modal state set - OTP:", otp, "Show:", true, "Countdown:", 30);
      
      // Start countdown timer (updates every second)
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          const newCount = prev - 1;
          if (newCount <= 0) {
            clearInterval(timerRef.current);
            return 0;
          }
          return newCount;
        });
      }, 1000);
      
      // Auto-expire after 30 seconds
      expireRef.current = setTimeout(async () => {
        console.log("⏰ 30 seconds elapsed, expiring OTP...");
        setIsExpired(true);
        await expireOtp(result.id);
        await logEvent("OTP_EXPIRED", `OTP expired for Delivery ID: ${did}`, {
          otpId: result.id,
          deliveryId: did,
        });
      }, 30000);
    } catch (error) {
      console.error("❌ Error generating OTP:", error);
      alert("Failed to generate OTP. Please check console for details.");
    }
  };

  const closeOtpModal = () => {
    console.log("🚪 Closing OTP modal...");
    setShowOtpModal(false);
    setGeneratedOtp("");
    setIsExpired(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (expireRef.current) {
      clearTimeout(expireRef.current);
      expireRef.current = null;
    }
  };

  // Debug: Log when modal state changes
  useEffect(() => {
    console.log("📊 Modal state changed:", showOtpModal ? "OPEN" : "CLOSED", "OTP:", generatedOtp);
  }, [showOtpModal, generatedOtp]);

  return (
    <>
      <div className="panel">
        <div className="row" style={{ alignItems: "end", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div className="label">📦 Delivery ID</div>
            <input
              className="input"
              placeholder="Example: DEL-1001"
              value={deliveryId}
              onChange={(e) => setDeliveryId(e.target.value)}
            />
          </div>
          <button className="btn primary" onClick={onGenerate}>
            🔐 Generate OTP
          </button>
        </div>

        <div style={{ 
          marginTop: 16, 
          fontSize: 13, 
          color: "var(--text-muted)",
          padding: "12px 16px",
          background: "rgba(251, 191, 36, 0.1)",
          borderRadius: "10px",
          border: "1px solid rgba(251, 191, 36, 0.2)"
        }}>
          ⚠️ OTP verification is done via physical keypad on the robot
        </div>

        <div className="divider" />

        <div className="label" style={{ marginBottom: 12 }}>📜 Delivery History</div>
        <div className="list">
          {latestOtps.map((o) => (
            <div key={o.id} className="listItem">
              <div style={{ fontWeight: 700, display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 15, color: "var(--text-primary)" }}>
                  📦 {o.deliveryId || "Delivery"}
                </span>
                {o.expired ? (
                  <span className="badge danger">Expired</span>
                ) : o.used ? (
                  <span className="badge ok">✓ Delivered</span>
                ) : (
                  <span className="badge info">⏳ Pending</span>
                )}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                🕒 {new Date(o.createdAt || Date.now()).toLocaleString()}
              </div>
            </div>
          ))}
          {!latestOtps.length ? (
            <div style={{ 
              textAlign: "center",
              padding: "30px 20px",
              color: "var(--text-muted)",
              fontSize: 14
            }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📦</div>
              <div>No deliveries yet.</div>
              <div style={{ fontSize: 12, marginTop: 8 }}>
                Generate an OTP to create a delivery
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {showOtpModal && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.9)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            animation: 'fadeIn 0.3s ease'
          }}
          onClick={closeOtpModal}
        >
          <div 
            style={{
              width: '90%',
              maxWidth: '600px',
              background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
              borderRadius: '24px',
              border: '3px solid #3b82f6',
              padding: '40px',
              boxShadow: '0 25px 80px rgba(0,0,0,0.9), 0 0 40px rgba(59, 130, 246, 0.3)',
              animation: 'slideUp 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ 
              fontSize: '32px',
              fontWeight: 'bold',
              color: isExpired ? '#ef4444' : '#3b82f6',
              marginBottom: '20px',
              textAlign: 'center'
            }}>
              {isExpired ? '❌ OTP Expired!' : '🔐 OTP Generated!'}
            </div>
            
            <div style={{ 
              fontSize: '18px', 
              color: '#cbd5e1',
              textAlign: 'center',
              marginBottom: '30px'
            }}>
              {isExpired ? 'This OTP is no longer valid' : 'Share this OTP with the customer'}
            </div>
            
            <div style={{
              fontSize: isExpired ? '48px' : '72px',
              fontWeight: 'bold',
              color: '#ffffff',
              padding: '40px',
              background: isExpired 
                ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' 
                : 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
              borderRadius: '20px',
              textAlign: 'center',
              marginBottom: '30px',
              letterSpacing: isExpired ? '5px' : '10px',
              fontFamily: 'monospace',
              boxShadow: isExpired 
                ? '0 8px 32px rgba(239, 68, 68, 0.5)' 
                : '0 8px 32px rgba(59, 130, 246, 0.5)'
            }}>
              {isExpired ? 'EXPIRED' : generatedOtp}
            </div>
            
            {!isExpired && (
              <div style={{ 
                fontSize: '24px', 
                fontWeight: 'bold',
                color: '#ffffff',
                padding: '20px',
                background: countdown <= 10 
                  ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' 
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                borderRadius: '15px',
                textAlign: 'center',
                marginBottom: '20px',
                boxShadow: countdown <= 10 
                  ? '0 8px 24px rgba(239, 68, 68, 0.4)' 
                  : '0 8px 24px rgba(16, 185, 129, 0.4)'
              }}>
                ⏱️ Expires in: {countdown}s
              </div>
            )}
            
            <div style={{ 
              fontSize: '14px', 
              color: '#fef3c7',
              padding: '15px',
              background: 'rgba(251, 191, 36, 0.2)',
              border: '1px solid rgba(251, 191, 36, 0.3)',
              borderRadius: '10px',
              textAlign: 'center',
              marginBottom: '30px'
            }}>
              ⚠️ Customer enters OTP on robot keypad
            </div>
            
            <div style={{ textAlign: 'center' }}>
              <button 
                onClick={closeOtpModal}
                className="btn primary"
                style={{
                  padding: '15px 50px',
                  fontSize: '18px',
                  minWidth: '160px'
                }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}