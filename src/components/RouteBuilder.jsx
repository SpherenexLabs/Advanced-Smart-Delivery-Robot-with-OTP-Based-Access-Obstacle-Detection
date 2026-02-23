import React, { useEffect, useState } from "react";
import { onValue } from "firebase/database";
import {
  routesRef,
  saveRoute,
  updateRoute,
  deleteRoute,
  writeRobot,
  logEvent,
} from "../rtdb";

const DIRECTIONS = [
  { value: "F", label: "Forward", icon: "▲" },
  { value: "B", label: "Backward", icon: "▼" },
  { value: "L", label: "Left", icon: "◄" },
  { value: "R", label: "Right", icon: "►" },
  { value: "S", label: "Stop", icon: "⬤" },
];

const dirLabel = (code) => DIRECTIONS.find((d) => d.value === code)?.label || code;
const dirIcon = (code) => DIRECTIONS.find((d) => d.value === code)?.icon || "";

const emptyStep = () => ({ dir: "F", seconds: 5 });

export default function RouteBuilder({ onAlert }) {
  // ── State ──────────────────────────────────────────────
  const [routes, setRoutes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [routeName, setRouteName] = useState("");
  const [steps, setSteps] = useState([emptyStep()]);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(null); // id of currently running route
  const [runProgress, setRunProgress] = useState(""); // label of current step

  // ── Load routes from Firebase in real-time ─────────────
  useEffect(() => {
    const unsub = onValue(routesRef(), (snap) => {
      if (!snap.exists()) {
        setRoutes([]);
        return;
      }
      const val = snap.val();
      const arr = Object.entries(val).map(([id, r]) => ({ id, ...r }));
      arr.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setRoutes(arr);
    });
    return () => unsub();
  }, []);

  // ── Step helpers ───────────────────────────────────────
  const addStep = () => setSteps((s) => [...s, emptyStep()]);

  const removeStep = (i) => setSteps((s) => s.filter((_, idx) => idx !== i));

  const updateStepField = (i, field, value) => {
    setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)));
  };

  const moveStep = (i, direction) => {
    setSteps((prev) => {
      const arr = [...prev];
      const target = direction === "up" ? i - 1 : i + 1;
      if (target < 0 || target >= arr.length) return arr;
      [arr[i], arr[target]] = [arr[target], arr[i]];
      return arr;
    });
  };

  // ── Form open / close ─────────────────────────────────
  const openCreate = () => {
    setEditingId(null);
    setRouteName("");
    setSteps([emptyStep()]);
    setShowForm(true);
  };

  const openEdit = (route) => {
    setEditingId(route.id);
    setRouteName(route.name);
    setSteps(
      (route.steps || []).map((s) => ({
        dir: s.dir,
        seconds: Number(s.seconds) || Number(s.ms ? s.ms / 1000 : 5),
      }))
    );
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setRouteName("");
    setSteps([emptyStep()]);
  };

  // ── Save ───────────────────────────────────────────────
  const handleSave = async () => {
    if (!routeName.trim()) {
      if (onAlert) onAlert("Validation", "Please enter a route name.");
      return;
    }
    if (steps.length === 0) {
      if (onAlert) onAlert("Validation", "Add at least one step.");
      return;
    }
    for (const s of steps) {
      if (!s.seconds || s.seconds <= 0) {
        if (onAlert) onAlert("Validation", "Each step must have a duration > 0 seconds.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: routeName.trim(),
        steps: steps.map((s) => ({ dir: s.dir, seconds: Number(s.seconds) })),
      };
      if (editingId) {
        await updateRoute(editingId, payload);
      } else {
        await saveRoute(payload);
      }
      closeForm();
    } catch (e) {
      console.error(e);
      if (onAlert) onAlert("Error", "Failed to save route.");
    }
    setSaving(false);
  };

  // ── Delete ─────────────────────────────────────────────
  const handleDelete = async (route) => {
    if (!window.confirm(`Delete route "${route.name}"?`)) return;
    try {
      await deleteRoute(route.id, route.name);
    } catch (e) {
      console.error(e);
      if (onAlert) onAlert("Error", "Failed to delete route.");
    }
  };

  // ── Run route ──────────────────────────────────────────
  const runRoute = async (route) => {
    if (!route?.steps?.length || running) return;
    setRunning(route.id);
    await writeRobot("Mode", "A");
    await logEvent("AUTO_ROUTE", `Started custom route: ${route.name}`);

    const stepsArr = route.steps;

    for (let i = 0; i < stepsArr.length; i++) {
      const s = stepsArr[i];
      const sec = Number(s.seconds) || 1;
      setRunProgress(`Step ${i + 1}/${stepsArr.length}: ${dirLabel(s.dir)} ${sec}s`);
      await writeRobot("direction", s.dir);
      await new Promise((r) => setTimeout(r, sec * 1000));
    }

    // Stop after route finishes
    await writeRobot("direction", "S");
    await logEvent("AUTO_ROUTE", `Completed custom route: ${route.name}`);
    setRunning(null);
    setRunProgress("");
  };

  // ── Render ─────────────────────────────────────────────
  return (
    <div className="routeBuilder">
      {/* Header */}
      <div className="rb-header">
        <div className="rb-title">🗺️ Custom Routes</div>
        <button className="btn primary rb-createBtn" onClick={openCreate}>
          + New Route
        </button>
      </div>

      {/* Running indicator */}
      {running && (
        <div className="rb-running">
          <span className="rb-runDot" /> {runProgress}
        </div>
      )}

      {/* Route list */}
      {routes.length === 0 && !showForm && (
        <div className="rb-empty">No custom routes yet. Create one!</div>
      )}

      {routes.map((route) => (
        <div key={route.id} className="rb-routeCard">
          <div className="rb-routeTop">
            <div className="rb-routeName">{route.name}</div>
            <div className="rb-routeActions">
              <button
                className="btn rb-iconBtn"
                title="Run"
                disabled={!!running}
                onClick={() => runRoute(route)}
              >
                ▶
              </button>
              <button
                className="btn rb-iconBtn"
                title="Edit"
                disabled={!!running}
                onClick={() => openEdit(route)}
              >
                ✏️
              </button>
              <button
                className="btn rb-iconBtn rb-deleteBtn"
                title="Delete"
                disabled={!!running}
                onClick={() => handleDelete(route)}
              >
                🗑️
              </button>
            </div>
          </div>

          <div className="rb-stepsList">
            {(route.steps || []).map((s, i) => (
              <span key={i} className="rb-stepChip">
                {dirIcon(s.dir)} {dirLabel(s.dir)} {s.seconds}s
              </span>
            ))}
          </div>
        </div>
      ))}

      {/* Create / Edit Form */}
      {showForm && (
        <div className="rb-formCard">
          <div className="rb-formTitle">
            {editingId ? "Edit Route" : "Create Route"}
          </div>

          <div className="rb-field">
            <label className="rb-label">Route Name</label>
            <input
              className="rb-input"
              type="text"
              placeholder="e.g. Kitchen Delivery"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
            />
          </div>

          <div className="rb-label" style={{ marginTop: 10 }}>Steps</div>

          {steps.map((step, i) => (
            <div key={i} className="rb-stepRow">
              <span className="rb-stepNum">{i + 1}</span>

              <select
                className="rb-select"
                value={step.dir}
                onChange={(e) => updateStepField(i, "dir", e.target.value)}
              >
                {DIRECTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.icon} {d.label}
                  </option>
                ))}
              </select>

              <input
                className="rb-input rb-secInput"
                type="number"
                min={1}
                max={999}
                value={step.seconds}
                onChange={(e) => updateStepField(i, "seconds", e.target.value)}
              />
              <span className="rb-secLabel">sec</span>

              <button
                className="btn rb-iconBtn rb-sm"
                title="Move Up"
                disabled={i === 0}
                onClick={() => moveStep(i, "up")}
              >
                ↑
              </button>
              <button
                className="btn rb-iconBtn rb-sm"
                title="Move Down"
                disabled={i === steps.length - 1}
                onClick={() => moveStep(i, "down")}
              >
                ↓
              </button>
              <button
                className="btn rb-iconBtn rb-deleteBtn rb-sm"
                title="Remove Step"
                disabled={steps.length <= 1}
                onClick={() => removeStep(i)}
              >
                ✕
              </button>
            </div>
          ))}

          <button className="btn rb-addStep" onClick={addStep}>
            + Add Step
          </button>

          <div className="rb-formActions">
            <button className="btn" onClick={closeForm}>
              Cancel
            </button>
            <button className="btn primary" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update Route" : "Save Route"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
