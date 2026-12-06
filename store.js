import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

export const readings = [];

export const events = [];
export const MAX_ITEMS = 300;

export function addEvent(type, description, source = "system", sensor = null) {
  const event = { id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`, timestamp: new Date().toISOString(), type, description, source, sensor };
  events.unshift(event);
  if (events.length > MAX_ITEMS) events.length = MAX_ITEMS;
  return event;
}
export function addReading(payload) {
  const reading = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    deviceId: payload.deviceId,
    source: payload.source || "device",
    timestamp: payload.timestamp || new Date().toISOString(),
    receivedAt: new Date().toISOString(),
    sensors: {
      temperatureC: payload.sensors?.temperatureC ?? null,
      humidityPct: payload.sensors?.humidityPct ?? null,
      soilMoisturePct: payload.sensors?.soilMoisturePct ?? null,
      rainDetected: payload.sensors?.rainDetected ?? null,
      tiltDeg: payload.sensors?.tiltDeg ?? null,
      vibrationDetected: payload.sensors?.vibrationDetected ?? null,
      vibrationLevel: payload.sensors?.vibrationLevel ?? null
    },
    gps: payload.gps ? {
      latitude: payload.gps.latitude ?? null,
      longitude: payload.gps.longitude ?? null,
      satellites: payload.gps.satellites ?? null,
      valid: payload.gps.valid ?? false
    } : null,
    health: payload.health || {}
  };
  readings.unshift(reading);
  if (readings.length > MAX_ITEMS) readings.length = MAX_ITEMS;
  addEvent("measurement", `${reading.source === "simulated" ? "Simulated" : "Device"} measurement received from ${reading.deviceId}.`, reading.source);
  return reading;
}
// TerraGuard Emergency Communication System
export let latestBroadcast = null;

export function createBroadcast({
  message,
  location = null,
  radiusMeters = 500,
  attempted = 0,
  delivered = 0,
  failed = 0,
  expired = 0
}) {
  latestBroadcast = {
    id: `TG-${Date.now()}`,
    title: "LANDSLIDE EMERGENCY ALERT",
    message,
    location,
    radiusMeters,
    status: "SENT",
    channel: "Web Push",
    attempted,
    delivered,
    failed,
    expired,
    timestamp: new Date().toISOString()
  };

  addEvent(
    "emergency_broadcast",
    `Emergency push broadcast attempted for ${attempted} subscribed browser(s).`,
    "system"
  );

  return latestBroadcast;
}

export function clearBroadcast() {
  latestBroadcast = null;
}


// Browser Web Push subscriptions (prototype: stored in memory)
export const pushSubscriptions = new Map();

export function savePushSubscription(subscription) {
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error("Invalid push subscription.");
  }

  pushSubscriptions.set(subscription.endpoint, subscription);
  return pushSubscriptions.size;
}

export function removePushSubscription(endpoint) {
  return pushSubscriptions.delete(endpoint);
}

export function getPushSubscriptions() {
  return [...pushSubscriptions.values()];
}

// --------------------------------------------------
// TERRAGUARD RESIDENT REGISTRATION STORAGE
// Local development storage; migrate to a database
// before public deployment.
// --------------------------------------------------

const residentDirectory = resolve(process.cwd(), "data");
const residentFile = resolve(residentDirectory, "residents.json");

mkdirSync(residentDirectory, { recursive: true });

function loadResidents() {
  try {
    return JSON.parse(readFileSync(residentFile, "utf8"));
  } catch {
    return [];
  }
}

let residents = loadResidents();

function saveResidents() {
  writeFileSync(
    residentFile,
    JSON.stringify(residents, null, 2),
    "utf8"
  );
}

export function registerVerifiedResident(phone) {
  if (typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("Phone number must be in international format.");
  }

  let resident = residents.find(item => item.phone === phone);

  if (resident) {
    resident.phoneVerified = true;
    resident.updatedAt = new Date().toISOString();
  } else {
    resident = {
      id: randomUUID(),
      phone,
      phoneVerified: true,
      locationConsent: false,
      pushConsent: false,
      latestLocation: null,
      pushSubscription: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    residents.push(resident);
  }

  saveResidents();

  return resident;
}

export function updateResidentConsent(
  residentId,
  { locationConsent, pushConsent }
) {
  const resident = residents.find(item => item.id === residentId);

  if (!resident) {
    throw new Error("Resident not found.");
  }

  if (typeof locationConsent === "boolean") {
    resident.locationConsent = locationConsent;

    if (!locationConsent) {
      resident.latestLocation = null;
    }
  }

  if (typeof pushConsent === "boolean") {
    resident.pushConsent = pushConsent;

    if (!pushConsent) {
      resident.pushSubscription = null;
    }
  }

  resident.updatedAt = new Date().toISOString();
  saveResidents();

  return resident;
}

export function updateResidentLocation(residentId, location) {
  const resident = residents.find(item => item.id === residentId);

  if (!resident) {
    throw new Error("Resident not found.");
  }

  if (!resident.locationConsent) {
    throw new Error("Resident has not consented to location use.");
  }

  const { latitude, longitude, accuracy } = location || {};

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isFinite(accuracy) ||
    accuracy < 0
  ) {
    throw new Error("Invalid GPS location.");
  }

  resident.latestLocation = {
    latitude,
    longitude,
    accuracy,
    updatedAt: new Date().toISOString()
  };

  resident.updatedAt = new Date().toISOString();
  saveResidents();

  return resident.latestLocation;
}

export function saveResidentPushSubscription(residentId, subscription) {
  const resident = residents.find(item => item.id === residentId);

  if (!resident) {
    throw new Error("Resident not found.");
  }

  if (!resident.pushConsent) {
    throw new Error("Resident has not consented to push notifications.");
  }

  if (
    !subscription?.endpoint ||
    !subscription?.keys?.p256dh ||
    !subscription?.keys?.auth
  ) {
    throw new Error("Invalid push subscription.");
  }

  resident.pushSubscription = subscription;
  resident.updatedAt = new Date().toISOString();

  saveResidents();

  return true;
}

export function getResidents() {
  return residents.map(resident => ({ ...resident }));
}

export function getEligibleResidents() {
  return residents.filter(resident =>
    resident.phoneVerified &&
    resident.locationConsent &&
    resident.pushConsent &&
    resident.latestLocation
  );
}

export function getResidentById(residentId) {
  const resident = residents.find(item => item.id === residentId);

  if (!resident) {
    return null;
  }

  return { ...resident };
}