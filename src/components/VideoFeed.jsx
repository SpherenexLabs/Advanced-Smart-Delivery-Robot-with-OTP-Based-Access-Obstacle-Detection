import React, { useEffect, useRef, useState } from "react";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import "@tensorflow/tfjs";
import { logEvent } from "../rtdb";

export default function VideoFeed() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const streamRef = useRef(null);
  const modelRef = useRef(null);
  const rafRef = useRef(null);
  const lastPersonCountRef = useRef(0);
  const isActiveRef = useRef(false);

  const [isActive, setIsActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [detectionInfo, setDetectionInfo] = useState("");
  const [personCount, setPersonCount] = useState(0);
  const [cameraName, setCameraName] = useState("");

  const getPreferredCamera = async () => {
    try {
      // NOTE: labels are visible only after permission granted
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");

      console.log("📹 Available cameras:", cams.map((d) => d.label || d.deviceId));

      if (!cams.length) return null;

      const external = cams.find((d) => {
        const label = (d.label || "").toLowerCase();
        return (
          label.includes("usb") ||
          label.includes("external") ||
          label.includes("webcam") ||
          (label.includes("camera") &&
            !label.includes("integrated") &&
            !label.includes("built-in"))
        );
      });

      return external || cams[0];
    } catch (e) {
      console.error("enumerateDevices error:", e);
      return null;
    }
  };

  const startWebcam = async () => {
    try {
      setError("");
      setLoading(true);
      setDetectionInfo("Starting camera...");

      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Webcam not supported in this browser.");
        setLoading(false);
        return;
      }

      // 1) Ask camera permission first (helps to get labels)
      // Try preferred camera after permission
      const preferred = await getPreferredCamera();

      const constraints = {
        video: preferred
          ? { deviceId: { exact: preferred.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Save stream
      streamRef.current = stream;

      // Update UI FIRST (video element already exists in DOM anyway)
      setIsActive(true);
      isActiveRef.current = true;
      setLoading(false);

      // Set camera name
      const label = preferred?.label || "Camera";
      setCameraName(label);

      setDetectionInfo("🤖 Loading AI model...");

      // Load model once
      if (!modelRef.current) {
        modelRef.current = await cocoSsd.load();
        console.log("✅ COCO-SSD model loaded");
      }

      setDetectionInfo("✅ AI Ready - Detecting...");
      startDetectionLoop();
    } catch (err) {
      console.error("Webcam start error:", err);

      if (err?.name === "NotAllowedError") {
        setError("Camera permission denied. Allow camera access in browser settings.");
      } else if (err?.name === "NotFoundError") {
        setError("No camera found. Please connect a camera device.");
      } else if (err?.name === "OverconstrainedError") {
        setError("Selected camera not available. Please try again or remove deviceId constraint.");
      } else {
        setError("Unable to access webcam.");
      }

      setLoading(false);
      setDetectionInfo("");
      setIsActive(false);
      isActiveRef.current = false;
    }
  };

  // Attach stream to video whenever stream/isActive changes
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;

    if (!video || !stream || !isActive) return;

    video.srcObject = stream;

    const playVideo = async () => {
      try {
        await video.play();
        console.log("✅ Video playing");
      } catch (e) {
        console.warn("Video play blocked:", e);
        // User gesture already happened (button click), so usually ok.
      }
    };

    // If metadata isn't ready yet, wait
    const onMeta = () => playVideo();
    video.addEventListener("loadedmetadata", onMeta);

    // Also attempt immediate play
    playVideo();

    return () => {
      video.removeEventListener("loadedmetadata", onMeta);
    };
  }, [isActive]);

  const startDetectionLoop = () => {
    const detectFrame = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const model = modelRef.current;

      if (!isActiveRef.current || !video || !canvas || !model) {
        rafRef.current = requestAnimationFrame(detectFrame);
        return;
      }

      // Make sure video has real dimensions
      if (!video.videoWidth || !video.videoHeight) {
        rafRef.current = requestAnimationFrame(detectFrame);
        return;
      }

      // Match canvas to video pixels
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      try {
        const preds = await model.detect(video);

        const persons = preds.filter((p) => p.class === "person" && p.score > 0.5);

        persons.forEach((p) => {
          const [x, y, w, h] = p.bbox;

          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, w, h);

          const label = `Person ${Math.round(p.score * 100)}%`;
          ctx.font = "bold 16px Arial";
          const tw = ctx.measureText(label).width;

          ctx.fillStyle = "#10b981";
          ctx.fillRect(x, Math.max(0, y - 26), tw + 12, 24);

          ctx.fillStyle = "#ffffff";
          ctx.fillText(label, x + 6, Math.max(18, y - 8));
        });

        const currentCount = persons.length;
        setPersonCount(currentCount);

        if (currentCount !== lastPersonCountRef.current) {
          if (currentCount > lastPersonCountRef.current) {
            logEvent("HUMAN_DETECTED", `${currentCount} person(s) detected`, {
              count: currentCount,
              camera: cameraName || "Unknown",
            });
          } else if (currentCount === 0 && lastPersonCountRef.current > 0) {
            logEvent("HUMAN_LEFT", "No persons detected", {
              previousCount: lastPersonCountRef.current,
              camera: cameraName || "Unknown",
            });
          }
          lastPersonCountRef.current = currentCount;
        }
      } catch (e) {
        console.error("Detection error:", e);
      }

      rafRef.current = requestAnimationFrame(detectFrame);
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(detectFrame);
  };

  const stopWebcam = () => {
    // Stop loop
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    // Stop stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    // Reset UI
    setIsActive(false);
    isActiveRef.current = false;
    setLoading(false);
    setError("");
    setDetectionInfo("");
    setPersonCount(0);
    setCameraName("");
    lastPersonCountRef.current = 0;

    // Clear canvas
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    // Clear video
    const video = videoRef.current;
    if (video) video.srcObject = null;
  };

  useEffect(() => {
    return () => stopWebcam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="videoContainer" style={{ position: "relative" }}>
      {/* Always render video + canvas (IMPORTANT FIX) */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: "100%",
          height: "auto",
          minHeight: 320,
          maxHeight: 450,
          objectFit: "cover",
          display: "block",
          borderRadius: 14,
          background: "#000",
        }}
      />

      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          borderRadius: 14,
        }}
      />

      {/* Overlay when inactive */}
      {!isActive && (
        <div className="videoPlaceholder" style={{ position: "absolute", inset: 0, borderRadius: 14 }}>
          <div style={{ textAlign: "center", maxWidth: 420 }}>
            <div style={{ fontSize: 44, marginBottom: 10 }}>🎥</div>

            <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 14, color: "var(--text-primary)" }}>
              Webcam Ready
            </div>

            {error && (
              <div
                style={{
                  fontSize: 13,
                  color: "var(--danger)",
                  marginBottom: 12,
                  padding: "10px 12px",
                  background: "rgba(239, 68, 68, 0.12)",
                  borderRadius: 10,
                }}
              >
                ⚠️ {error}
              </div>
            )}

            <button className="btn primary" onClick={startWebcam} disabled={loading}>
              {loading ? "Starting..." : "Start Webcam"}
            </button>

            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 12, lineHeight: 1.5 }}>
              Click to activate live video feed with AI person detection
            </div>
          </div>
        </div>
      )}

      {/* Overlay badges when active */}
      {isActive && (
        <>
          {cameraName && (
            <div
              style={{
                position: "absolute",
                top: 12,
                left: 12,
                padding: "8px 12px",
                background: "rgba(15, 23, 42, 0.82)",
                border: "1px solid rgba(16, 185, 129, 0.35)",
                borderRadius: 10,
                color: "#10b981",
                fontSize: 12,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span>📹</span>
              <span>{cameraName}</span>
            </div>
          )}

          <div
            style={{
              position: "absolute",
              bottom: 12,
              left: 12,
              padding: "10px 12px",
              background: personCount > 0 ? "rgba(16,185,129,0.88)" : "rgba(15,23,42,0.82)",
              border: personCount > 0 ? "1px solid rgba(16,185,129,0.9)" : "1px solid rgba(59,130,246,0.25)",
              borderRadius: 12,
              color: "#fff",
              fontSize: 13,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span style={{ fontSize: 18 }}>👤</span>
            <span>
              {personCount > 0 ? `${personCount} Person${personCount > 1 ? "s" : ""} Detected` : "No Person Detected"}
            </span>
          </div>

          {detectionInfo && (
            <div
              style={{
                position: "absolute",
                bottom: 12,
                right: 12,
                padding: "8px 12px",
                background: "rgba(15, 23, 42, 0.82)",
                border: "1px solid rgba(59,130,246,0.25)",
                borderRadius: 10,
                color: "#3b82f6",
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              {detectionInfo}
            </div>
          )}

          <button className="videoToggle" onClick={stopWebcam} title="Stop Webcam">
            Stop
          </button>
        </>
      )}
    </div>
  );
}