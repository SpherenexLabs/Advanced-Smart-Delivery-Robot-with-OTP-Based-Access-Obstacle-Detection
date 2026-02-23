import React, { useEffect, useState } from "react";
import { onValue, query, limitToLast } from "firebase/database";
import { useAuth } from "../auth/AuthProvider";
import { robotRef, writeRobot, logEvent } from "../rtdb";
import VideoFeed from "../components/VideoFeed";
import StatusCards from "../components/StatusCards";
import ControlPanel from "../components/ControlPanel";
import OTPPanel from "../components/OTPPanel";
import Notifications from "../components/Notifications";
import RouteBuilder from "../components/RouteBuilder";
import Modal from "../components/Modal";
import "../style.css";

const LOW_BATTERY_THRESHOLD = 20;

export default function Dashboard() {
  const { logout, user } = useAuth();

  const [robot, setRobot] = useState({
    Battery: 0,
    Door: 0,
    Mode: "M",
    OTP: "",
    Obstacle: 0,
    direction: "S",
  });

  const [events, setEvents] = useState([]);
  const [modal, setModal] = useState({ open: false, title: "", message: "" });

  const showAlert = (title, message) => {
    setModal({ open: true, title, message });
  };

  useEffect(() => {
    const unsubRobot = onValue(robotRef(""), (snap) => {
      const val = snap.val() || {};
      setRobot((prev) => ({ ...prev, ...val }));
    });

    const evQ = query(robotRef("events"), limitToLast(30));
    const unsubEvents = onValue(evQ, (snap) => {
      const v = snap.val() || {};
      const arr = Object.entries(v).map(([id, e]) => ({ id, ...e }));
      arr.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      setEvents(arr);
    });

    return () => {
      unsubRobot();
      unsubEvents();
    };
  }, []);

  // Auto-stop on Obstacle = 1
  useEffect(() => {
    const obs = Number(robot.Obstacle || 0);
    if (obs === 1) {
      (async () => {
        await writeRobot("direction", "S");
        await logEvent("OBSTACLE", "Obstacle detected. Robot stopped automatically.");
      })();

      showAlert(
        "⚠️ Obstacle Detected",
        "An obstacle has been detected in the robot's path. The robot has been automatically stopped for safety."
      );
    }
  }, [robot.Obstacle]);

  // Auto-stop on Low Battery
  useEffect(() => {
    const b = Number(robot.Battery || 0);
    if (b > 0 && b <= LOW_BATTERY_THRESHOLD) {
      (async () => {
        await writeRobot("direction", "S");
        await logEvent("BATTERY_LOW", `Battery low (${b}%). Robot stopped automatically.`, {
          battery: b,
        });
      })();

      showAlert(
        "🔋 Battery Low",
        `Battery level is critically low at ${b}%. The robot has been stopped. Please recharge immediately.`
      );
    }
  }, [robot.Battery]);

  return (
    <div className="page">
      <div className="topbar">
        <div>
          <div className="brand">🤖 Smart Delivery Robot</div>
          <div className="tiny">👤 Admin: {user?.email}</div>
        </div>

        <button className="btn primary" onClick={logout}>
          🚪 Logout
        </button>
      </div>

      <div className="grid">
        <div className="col col2">
          <div className="card">
            <div className="cardHead">
              <div className="title">📹 Live Video Feed</div>
              <div className="sub">Device webcam • Real-time monitoring • Human detection</div>
            </div>
            <VideoFeed />
          </div>

          <div className="card">
            <div className="cardHead">
              <div className="title">📊 Live Status</div>
              <div className="sub">Real-time monitoring of robot sensors and state</div>
            </div>
            <StatusCards robot={robot} />
          </div>
        </div>

        <div className="col col1">
          <div className="card">
            <div className="cardHead">
              <div className="title">🎮 Control Panel</div>
              <div className="sub">Manual/Auto mode switching • Direction control • Pre-programmed routes</div>
            </div>
            <ControlPanel robot={robot} onAlert={showAlert} />
          </div>

          <div className="card">
            <div className="cardHead">
              <div className="title">🔐 OTP & Delivery</div>
              <div className="sub">Secure delivery system with OTP verification</div>
            </div>
            <OTPPanel robot={robot} />
          </div>

          <div className="card">
            <div className="cardHead">
              <div className="title">🗺️ Route Builder</div>
              <div className="sub">Create, edit & run custom routes with directions and durations</div>
            </div>
            <RouteBuilder onAlert={showAlert} />
          </div>

          <div className="card">
            <div className="cardHead">
              <div className="title">🔔 Notifications</div>
              <div className="sub">Activity log • System alerts • Delivery events</div>
            </div>
            <Notifications events={events} />
          </div>
        </div>
      </div>

      <Modal
        open={modal.open}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
      />
    </div>
  );
}