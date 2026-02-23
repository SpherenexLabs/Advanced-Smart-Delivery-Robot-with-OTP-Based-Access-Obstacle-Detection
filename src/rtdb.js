import { ref, set, push, update, remove, get } from "firebase/database";
import { db } from "./firebase";

export const ROBOT_PATH = "Smart_Delivery_Robot";

export function robotRef(child = "") {
  return ref(db, child ? `${ROBOT_PATH}/${child}` : ROBOT_PATH);
}

export async function writeRobot(key, value) {
  await set(robotRef(key), value);
}

export async function logEvent(type, message, extra = {}) {
  const eventsRef = robotRef("events");
  const payload = {
    type,
    message,
    ...extra,
    ts: Date.now(),
  };
  await push(eventsRef, payload);
}

export async function createOtp({ otp, deliveryId }) {
  console.log("📤 Creating OTP:", otp, "for delivery:", deliveryId);
  
  // Set "current OTP" for robot to read - DO THIS FIRST
  await writeRobot("OTP", String(otp));
  console.log("✅ OTP written to Firebase OTP field:", otp);
  
  // Store OTP history
  const otpsRef = robotRef("otps");
  const otpEntryRef = push(otpsRef);
  const payload = {
    otp: String(otp),
    deliveryId: String(deliveryId || ""),
    createdAt: Date.now(),
    used: false,
    expired: false,
  };
  await set(otpEntryRef, payload);
  console.log("✅ OTP saved to history");

  await logEvent("OTP_CREATED", `OTP generated for Delivery ID: ${deliveryId}`, {
    otp: String(otp),
    deliveryId: String(deliveryId || ""),
  });

  return { id: otpEntryRef.key, ...payload };
}

export async function markOtpUsed(otpId) {
  await update(robotRef(`otps/${otpId}`), { used: true, usedAt: Date.now() });
}

export async function expireOtp(otpId) {
  console.log("⏰ Expiring OTP:", otpId);
  await update(robotRef(`otps/${otpId}`), { expired: true, expiredAt: Date.now() });
  await writeRobot("OTP", "");
  console.log("✅ OTP expired and cleared from Firebase");
}

// ── Custom Routes CRUD ──────────────────────────────────

const ROUTES_PATH = `${ROBOT_PATH}/custom_routes`;

export function routesRef(childKey = "") {
  return ref(db, childKey ? `${ROUTES_PATH}/${childKey}` : ROUTES_PATH);
}

export async function saveRoute(route) {
  // route = { name, steps: [{ dir, seconds }] }
  const routeRef = push(routesRef());
  const payload = {
    name: route.name,
    steps: route.steps,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await set(routeRef, payload);
  await logEvent("ROUTE_CREATED", `Custom route "${route.name}" created`, { routeName: route.name });
  return { id: routeRef.key, ...payload };
}

export async function updateRoute(routeId, route) {
  await update(routesRef(routeId), {
    name: route.name,
    steps: route.steps,
    updatedAt: Date.now(),
  });
  await logEvent("ROUTE_UPDATED", `Custom route "${route.name}" updated`, { routeName: route.name });
}

export async function deleteRoute(routeId, routeName) {
  await remove(routesRef(routeId));
  await logEvent("ROUTE_DELETED", `Custom route "${routeName}" deleted`, { routeName });
}

export async function getRoutes() {
  const snap = await get(routesRef());
  if (!snap.exists()) return [];
  const val = snap.val();
  return Object.entries(val).map(([id, r]) => ({ id, ...r }));
}