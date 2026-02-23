import React from "react";

function Pill({ label, value, emoji }) {
  return (
    <div className="pill">
      {emoji && <div style={{ fontSize: 28, marginBottom: 8 }}>{emoji}</div>}
      <div className="pillLabel">{label}</div>
      <div className="pillValue">{value}</div>
    </div>
  );
}

export default function StatusCards({ robot }) {
  const battery = Number(robot.Battery || 0);
  const obstacle = Number(robot.Obstacle || 0);
  const door = Number(robot.Door || 0);
  const mode = robot.Mode || "M";
  const direction = robot.direction || "S";
  
  const directionMap = {
    'F': '⬆️ Forward',
    'B': '⬇️ Backward',
    'L': '⬅️ Left',
    'R': '➡️ Right',
    'S': '⏹️ Stopped'
  };

  return (
    <div className="statusWrap">
      <Pill 
        label="Mode" 
        value={mode === "M" ? "Manual" : "Auto"} 
        emoji={mode === "M" ? "🎮" : "🤖"}
      />
      <Pill 
        label="Direction" 
        value={directionMap[direction] || direction}
      />
      <Pill 
        label="Door Status" 
        value={door === 1 ? "🔓 Open" : "🔒 Closed"}
      />
      <Pill 
        label="Obstacle" 
        value={obstacle === 1 ? "⚠️ Detected" : "✓ Clear"}
      />
      
      <div className="batteryPill">
        <div style={{ fontSize: 32, marginBottom: 8 }}>🔋</div>
        <div className="pillLabel">Battery Level</div>
        <div className="pillValue" style={{ fontSize: 32, fontWeight: 900 }}>{battery}%</div>
        <div className="batteryBar">
          <div 
            className="batteryFill" 
            style={{ 
              width: `${Math.max(0, Math.min(100, battery))}%`,
              background: battery <= 20 
                ? 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)' 
                : battery <= 50 
                ? 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)' 
                : 'linear-gradient(90deg, #10b981 0%, #059669 100%)'
            }} 
          />
        </div>
        {battery <= 20 && (
          <div style={{ 
            marginTop: 12, 
            fontSize: 13, 
            color: '#ef4444',
            fontWeight: 700,
            textAlign: 'center'
          }}>
            ⚠️ Low Battery - Please Recharge!
          </div>
        )}
      </div>
    </div>
  );
}