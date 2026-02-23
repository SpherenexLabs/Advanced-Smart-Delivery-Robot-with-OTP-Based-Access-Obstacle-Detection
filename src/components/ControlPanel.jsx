// import React, { useMemo, useState } from "react";
// import { writeRobot, logEvent } from "../rtdb";
// import RouteBuilder from "./RouteBuilder";

// export default function ControlPanel({ robot, onAlert }) {
//   const isManual = (robot.Mode || "M") === "M";
//   const [routeRunning, setRouteRunning] = useState(false);

//   const changeMode = async () => {
//     const newMode = isManual ? "A" : "M";
//     await writeRobot("Mode", newMode);
//     await logEvent("MODE", `Mode changed to ${newMode === "M" ? "Manual" : "Auto"}`, { mode: newMode });
//     if (onAlert) {
//       onAlert("Mode Changed", `Robot mode switched to ${newMode === "M" ? "Manual" : "Autonomous"}`);
//     }
//   };

//   const sendDir = async (dir) => {
//     if (!isManual) return;
//     await writeRobot("direction", dir);
//     await logEvent("DIRECTION", `Direction set to ${dir}`, { dir });
//   };

//   const dirDisabled = !isManual || routeRunning;

//   // Timer-based route example (edit durations as you want)
//   const routes = useMemo(() => {
//     return [
//       {
//         name: "Route 1 (Simple)",
//         steps: [
//           { dir: "F", ms: 9000 },
//           { dir: "R", ms: 8000 },
//           { dir: "F", ms: 9500 },
//           { dir: "S", ms: 5000 },
//         ],
//       },
//       {
//         name: "Route 2 (Delivery)",
//         steps: [
//           { dir: "F", ms: 2500 },
//           { dir: "L", ms: 900 },
//           { dir: "F", ms: 1800 },
//           { dir: "S", ms: 500 },
//         ],
//       },
//     ];
//   }, []);

//   const runRoute = async (route) => {
//     if (!route?.steps?.length) return;
//     setRouteRunning(true);
//     await writeRobot("Mode", "A"); // auto during route
//     await logEvent("AUTO_ROUTE", `Started ${route.name}`);

//     let cancelled = false;
//     const cancelIf = () => cancelled;

//     // run sequentially using chained timeouts
//     const runStep = (i) => {
//       if (cancelIf()) return;
//       if (i >= route.steps.length) {
//         setRouteRunning(false);
//         logEvent("AUTO_ROUTE", `Completed ${route.name}`);
//         return;
//       }
//       const s = route.steps[i];
//       writeRobot("direction", s.dir);
//       setTimeout(() => runStep(i + 1), s.ms);
//     };

//     runStep(0);

//     return () => {
//       cancelled = true;
//     };
//   };

//   const stopAll = async () => {
//     await writeRobot("direction", "S");
//     await logEvent("STOP", "Stop command sent");
//   };

//   return (
//     <div className="panel">
//       <div className="modeSection">
//         <div className="modeInfo">
//           <div className="modeLabel">Current Mode</div>
//           <div className={isManual ? "modeBadge manual" : "modeBadge auto"}>
//             {isManual ? "Manual" : "Autonomous"}
//           </div>
//         </div>
//         <button className="btn mode" onClick={changeMode}>
//           {isManual ? "Switch to Auto" : "Switch to Manual"}
//         </button>
//       </div>

//       <div className="divider" />

//       <div className="directionControl">
//         <div className="dirLabel">Direction Control</div>
//         <div className="circularPad">
//           <button 
//             className="dirBtn up" 
//             disabled={dirDisabled} 
//             onClick={() => sendDir("F")}
//             title="Forward"
//           >
//             ▲
//           </button>
          
//           <button 
//             className="dirBtn left" 
//             disabled={dirDisabled} 
//             onClick={() => sendDir("L")}
//             title="Left"
//           >
//             ◄
//           </button>
          
//           <button 
//             className="dirBtn center" 
//             onClick={stopAll}
//             title="Stop"
//           >
//             ⬤
//           </button>
          
//           <button 
//             className="dirBtn right" 
//             disabled={dirDisabled} 
//             onClick={() => sendDir("R")}
//             title="Right"
//           >
//             ►
//           </button>
          
//           <button 
//             className="dirBtn down" 
//             disabled={dirDisabled} 
//             onClick={() => sendDir("B")}
//             title="Backward"
//           >
//             ▼
//           </button>
//         </div>
        
//         {!isManual && (
//           <div className="dirHint">Direction control disabled in Auto mode</div>
//         )}
//       </div>

//       <div className="divider" />

//       <div className="routeSection">
//         <div className="routeLabel">Quick Routes</div>
//         <div className="routeButtons">
//           {routes.map((r) => (
//             <button key={r.name} className="btn route" disabled={routeRunning} onClick={() => runRoute(r)}>
//               {routeRunning ? "Running..." : r.name}
//             </button>
//           ))}
//         </div>
//       </div>

//       <div className="divider" />

//       <RouteBuilder onAlert={onAlert} />

//       <div className="divider" />

//       <button className="btn emergency" onClick={stopAll}>
//         ⚠ Emergency Stop
//       </button>
//     </div>
//   );
// }

import React, { useMemo, useState } from "react";
import { writeRobot, logEvent } from "../rtdb";
// REMOVE RouteBuilder import
// import RouteBuilder from "./RouteBuilder";

export default function ControlPanel({ robot, onAlert }) {
  const isManual = (robot.Mode || "M") === "M";
  const [routeRunning, setRouteRunning] = useState(false);

  const changeMode = async () => {
    try {
      const newMode = isManual ? "A" : "M";
      await writeRobot("Mode", newMode);
      await logEvent("MODE", `Mode changed to ${newMode === "M" ? "Manual" : "Auto"}`, {
        mode: newMode,
      });
      onAlert?.("Mode Changed", `Robot mode switched to ${newMode === "M" ? "Manual" : "Autonomous"}`);
    } catch (e) {
      console.error(e);
      onAlert?.("Error", "Failed to change mode.");
    }
  };

  const sendDir = async (dir) => {
    if (!isManual) return;
    try {
      await writeRobot("direction", dir);
      await logEvent("DIRECTION", `Direction set to ${dir}`, { dir });
    } catch (e) {
      console.error(e);
      onAlert?.("Error", "Failed to send direction.");
    }
  };

  const dirDisabled = !isManual || routeRunning;

  // Timer-based route example (edit durations as you want)
  const routes = useMemo(() => {
    return [
      {
        name: "Route 1 (Simple)",
        steps: [
          { dir: "F", ms: 9000 },
          { dir: "R", ms: 8000 },
          { dir: "F", ms: 9500 },
          { dir: "S", ms: 5000 },
        ],
      },
      {
        name: "Route 2 (Delivery)",
        steps: [
          { dir: "F", ms: 2500 },
          { dir: "L", ms: 900 },
          { dir: "F", ms: 1800 },
          { dir: "S", ms: 500 },
        ],
      },
    ];
  }, []);

  const runRoute = async (route) => {
    if (!route?.steps?.length) return;

    try {
      setRouteRunning(true);
      await writeRobot("Mode", "A"); // auto during route
      await logEvent("AUTO_ROUTE", `Started ${route.name}`);

      // Run sequentially
      for (let i = 0; i < route.steps.length; i++) {
        const s = route.steps[i];
        await writeRobot("direction", s.dir);
        await new Promise((r) => setTimeout(r, Number(s.ms) || 0));
      }

      await writeRobot("direction", "S");
      await logEvent("AUTO_ROUTE", `Completed ${route.name}`);
    } catch (e) {
      console.error(e);
      onAlert?.("Error", "Quick route failed.");
      // Safety stop
      try {
        await writeRobot("direction", "S");
      } catch {}
    } finally {
      setRouteRunning(false);
    }
  };

  const stopAll = async () => {
    try {
      await writeRobot("direction", "S");
      await logEvent("STOP", "Stop command sent");
    } catch (e) {
      console.error(e);
      onAlert?.("Error", "Stop failed.");
    }
  };

  return (
    <div className="panel">
      <div className="modeSection">
        <div className="modeInfo">
          <div className="modeLabel">Current Mode</div>
          <div className={isManual ? "modeBadge manual" : "modeBadge auto"}>
            {isManual ? "Manual" : "Autonomous"}
          </div>
        </div>
        <button className="btn mode" onClick={changeMode}>
          {isManual ? "Switch to Auto" : "Switch to Manual"}
        </button>
      </div>

      <div className="divider" />

      <div className="directionControl">
        <div className="dirLabel">Direction Control</div>
        <div className="circularPad">
          <button
            className="dirBtn up"
            disabled={dirDisabled}
            onClick={() => sendDir("F")}
            title="Forward"
          >
            ▲
          </button>

          <button
            className="dirBtn left"
            disabled={dirDisabled}
            onClick={() => sendDir("L")}
            title="Left"
          >
            ◄
          </button>

          <button className="dirBtn center" onClick={stopAll} title="Stop">
            ⬤
          </button>

          <button
            className="dirBtn right"
            disabled={dirDisabled}
            onClick={() => sendDir("R")}
            title="Right"
          >
            ►
          </button>

          <button
            className="dirBtn down"
            disabled={dirDisabled}
            onClick={() => sendDir("B")}
            title="Backward"
          >
            ▼
          </button>
        </div>

        {!isManual && <div className="dirHint">Direction control disabled in Auto mode</div>}
      </div>

      <div className="divider" />

      <div className="routeSection">
        <div className="routeLabel">Quick Routes</div>
        <div className="routeButtons">
          {routes.map((r) => (
            <button
              key={r.name}
              className="btn route"
              disabled={routeRunning}
              onClick={() => runRoute(r)}
            >
              {routeRunning ? "Running..." : r.name}
            </button>
          ))}
        </div>
      </div>

      <div className="divider" />

      <button className="btn emergency" onClick={stopAll}>
        ⚠ Emergency Stop
      </button>
    </div>
  );
}