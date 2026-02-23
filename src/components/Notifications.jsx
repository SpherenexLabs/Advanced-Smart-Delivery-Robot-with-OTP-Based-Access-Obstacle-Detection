import React from "react";

function badge(type) {
  const t = String(type || "").toUpperCase();
  if (t.includes("OBSTACLE") || t.includes("STOP") || t.includes("EMERGENCY")) return "badge danger";
  if (t.includes("BATTERY")) return "badge warn";
  if (t.includes("OTP") || t.includes("DELIVERY")) return "badge info";
  if (t.includes("DOOR") || t.includes("DELIVERED") || t.includes("SUCCESS")) return "badge ok";
  if (t.includes("MODE") || t.includes("DIRECTION")) return "badge info";
  return "badge info";
}

function getEventEmoji(type) {
  const t = String(type || "").toUpperCase();
  if (t.includes("OBSTACLE")) return "⚠️";
  if (t.includes("BATTERY")) return "🔋";
  if (t.includes("OTP")) return "🔐";
  if (t.includes("DOOR")) return "🚪";
  if (t.includes("MODE")) return "🎮";
  if (t.includes("DIRECTION")) return "🧭";
  if (t.includes("STOP")) return "🛑";
  if (t.includes("ROUTE")) return "🗺️";
  return "📌";
}

export default function Notifications({ events }) {
  return (
    <div className="list">
      {events.map((e) => (
        <div key={e.id} className="listItem">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 18 }}>{getEventEmoji(e.type)}</span>
              <span className={badge(e.type)}>{e.type || "EVENT"}</span>
            </div>
            <span className="tiny" style={{ fontSize: 11 }}>
              {new Date(e.ts || Date.now()).toLocaleString()}
            </span>
          </div>
          <div style={{ 
            marginTop: 6, 
            fontSize: 14, 
            color: 'var(--text-secondary)',
            lineHeight: 1.5
          }}>
            {e.message}
          </div>
        </div>
      ))}
      {!events.length ? (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px 20px',
          color: 'var(--text-muted)',
          fontSize: 14
        }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔔</div>
          <div>No notifications yet.</div>
          <div style={{ fontSize: 12, marginTop: 8 }}>
            System events will appear here
          </div>
        </div>
      ) : null}
    </div>
  );
}