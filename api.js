import { Router } from "express";
import {
  addEvent,
  addReading,
  readings,
  events,
  latestBroadcast,
  createBroadcast,
  clearBroadcast,
  savePushSubscription,
  removePushSubscription,
  getPushSubscriptions,
  registerVerifiedResident,
  updateResidentConsent,
  updateResidentLocation,
  saveResidentPushSubscription,
  getEligibleResidents,
  getResidentById
} from "../services/store.js";
import { validatePayload } from "../utils/validate.js";
import {
  isPushConfigured,
  getVapidPublicKey,
  sendPushNotification
} from "../services/push.js";

const router = Router();
const staleAfter = Number(process.env.STALE_AFTER_SECONDS || 60);
router.get("/health", (_req, res) => res.json({ ok: true, service: "landslide-monitor-api", timestamp: new Date().toISOString(), uptimeSeconds: Math.round(process.uptime()) }));
router.get("/sensors/latest", (_req, res) => {
  const latest = readings.find(r => r.source === "device") || readings[0] || null;
  const ageSeconds = latest ? Math.max(0, (Date.now() - Date.parse(latest.receivedAt)) / 1000) : null;
  res.json({ data: latest, status: !latest ? "awaiting_data" : ageSeconds > staleAfter ? "stale" : "online", ageSeconds, staleAfterSeconds: staleAfter });
});
router.get("/sensors/history", (req, res) => {
  const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
  res.json({ data: readings.slice(0, limit), count: Math.min(readings.length, limit) });
});
// Current landslide alert status - uses real device readings only
router.get("/alerts/current", (_req, res) => {
  // Never trigger public alerts from simulated readings
  const latest = readings.find(r => r.source === "device") || null;

  if (!latest) {
    return res.json({
      active: false,
      level: "neutral",
      label: "Awaiting data",
      message: "No real sensor readings are available.",
      source: null
    });
  }

  const ageSeconds = Math.max(
    0,
    (Date.now() - Date.parse(latest.receivedAt)) / 1000
  );

  if (ageSeconds > staleAfter) {
    return res.json({
      active: false,
      level: "neutral",
      label: "Insufficient data",
      message: "Sensor readings are outdated. Alert assessment is unavailable.",
      source: "device",
      ageSeconds
    });
  }

  const sensors = latest.sensors || {};
  const soil = sensors.soilMoisturePct;
  const rain = sensors.rainDetected;
  const tilt = sensors.tiltDeg;

  if (soil == null || rain == null || tilt == null) {
    return res.json({
      active: false,
      level: "neutral",
      label: "Insufficient data",
      message: "One or more critical sensor readings are missing.",
      source: "device",
      ageSeconds
    });
  }

  let level = "good";
  let label = "Normal";
  let message = "No demonstration warning thresholds are currently crossed.";

  // Demonstration thresholds - not validated emergency criteria
  if (soil >= 80 && rain === true && tilt >= 4) {
    level = "danger";
    label = "High";
    message = "High-risk sensor conditions detected. Move away from the monitored hazard area and follow official instructions.";
  } else if (soil >= 65 || rain === true || tilt >= 2) {
    level = "warning";
    label = "Warning";
    message = "Warning-level sensor conditions detected. Stay alert and follow local safety guidance.";
  }

  return res.json({
    active: level === "warning" || level === "danger",
    level,
    label,
    message,
    source: "device",
    readingId: latest.id,
    receivedAt: latest.receivedAt,
    ageSeconds,
    sensors: {
      soilMoisturePct: soil,
      rainDetected: rain,
      tiltDeg: tilt
    }
  });
});
router.get("/events", (req, res) => res.json({ data: events.slice(0, Math.min(300, Number(req.query.limit) || 100)) }));
router.post("/sensors", (req, res) => {
  const errors = validatePayload(req.body);
  if (errors.length) return res.status(400).json({ error: "Invalid sensor payload", details: errors });
  if (req.body.source === "simulated") return res.status(400).json({ error: "Use /api/demo/sample for simulated readings." });
  const reading = addReading({ ...req.body, source: "device" });
  addEvent("device_update", `Data accepted from ${reading.deviceId}.`, "device");
  res.status(201).json({ message: "Sensor reading accepted", data: reading });
});
router.post("/demo/sample", (_req, res) => {
  const sample = {
    deviceId: "DEMO-NODE-01", source: "simulated", timestamp: new Date().toISOString(),
    sensors: {
      temperatureC: Number((21 + Math.random() * 9).toFixed(1)),
      humidityPct: Math.round(48 + Math.random() * 40),
      soilMoisturePct: Math.round(25 + Math.random() * 60),
      rainDetected: Math.random() > 0.65,
      tiltDeg: Number((Math.random() * 5).toFixed(2))
    },
    health: { temperature: "ok", humidity: "ok", soilMoisture: "ok", rain: "ok", tilt: "ok", wifi: "ok" }
  };
  const reading = addReading(sample);
  addEvent("demo", "Synthetic demo sample generated. Not real sensor data.", "simulated");
  res.status(201).json({ message: "SIMULATED DATA — NOT REAL SENSOR READINGS", data: reading });
});
router.post("/demo/clear", (_req, res) => {
  const removed = readings.filter(r => r.source === "simulated").length;
  for (let i = readings.length - 1; i >= 0; i--) if (readings[i].source === "simulated") readings.splice(i, 1);
  for (let i = events.length - 1; i >= 0; i--) if (events[i].source === "simulated") events.splice(i, 1);
  addEvent("demo_cleared", `Cleared ${removed} simulated reading(s).`, "system");
  res.json({ message: "Demo data cleared", removed });
});
// ========================================
// TERRAGUARD EMERGENCY COMMUNICATION SYSTEM
// ========================================

// Get latest broadcast
router.get("/communication/status", (_req, res) => {
  res.json({
    active: Boolean(latestBroadcast),
    broadcast: latestBroadcast
  });
});

// Start a jury demonstration broadcast
router.post("/communication/demo-broadcast", (_req, res) => {
  const broadcast = createBroadcast({
    message:
      "LANDSLIDE WARNING: Potential slope instability has been detected. Stay away from the monitored hazard area and follow official safety instructions.",
    location: null,
    radiusMeters: 500
  });

  res.status(201).json({
    message: "Broadcast simulation started.",
    broadcast
  });
});

// Clear the demonstration broadcast
router.post("/communication/clear", (_req, res) => {
  clearBroadcast();

  addEvent(
    "broadcast_cleared",
    "Emergency broadcast cleared.",
    "system"
  );

  res.json({ message: "Broadcast cleared." });
});

// Return the public VAPID key to the frontend
router.get("/communication/push/public-key", (_req, res) => {
  res.json({
    configured: isPushConfigured,
    publicKey: getVapidPublicKey()
  });
});
// ========================================
// TERRAGUARD PUBLIC RESIDENT REGISTRATION
// ========================================

// Register a resident (demo phone verification only)
router.post("/residents/register", (req, res) => {
  try {
    const resident = registerVerifiedResident(req.body.phone);

    res.status(201).json({
      success: true,
      residentId: resident.id,
      message: "Demo registration successful."
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Save resident location and notification consent
router.patch("/residents/:residentId/consent", (req, res) => {
  try {
    const resident = updateResidentConsent(
      req.params.residentId,
      {
        locationConsent: req.body.locationConsent,
        pushConsent: req.body.pushConsent
      }
    );

    res.json({
      success: true,
      locationConsent: resident.locationConsent,
      pushConsent: resident.pushConsent
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update resident's latest phone GPS location
router.post("/residents/:residentId/location", (req, res) => {
  try {
    const location = updateResidentLocation(
      req.params.residentId,
      req.body
    );

    res.json({
      success: true,
      location
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Save push subscription against a particular resident
router.post("/residents/:residentId/push/subscribe", (req, res) => {
  try {
    saveResidentPushSubscription(
      req.params.residentId,
      req.body.subscription
    );

    res.status(201).json({
      success: true,
      message: "Resident push subscription saved."
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Save a browser's push subscription
router.post("/communication/push/subscribe", (req, res) => {
  try {
    const count = savePushSubscription(req.body.subscription);

    res.status(201).json({
      success: true,
      subscriptionCount: count
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Remove a browser's push subscription
router.post("/communication/push/unsubscribe", (req, res) => {
  const endpoint = req.body.endpoint;

  if (!endpoint) {
    return res.status(400).json({ error: "Subscription endpoint is required." });
  }

  removePushSubscription(endpoint);

  res.json({ success: true });
});

// Send a test notification to subscribed browsers
router.post("/communication/push/test", async (_req, res) => {
  if (!isPushConfigured) {
    return res.status(503).json({
      error: "Web Push is not configured. Check backend/.env."
    });
  }

  const subscriptions = getPushSubscriptions();

  if (subscriptions.length === 0) {
    return res.status(404).json({
      error: "No browser devices have subscribed yet."
    });
  }

  const results = await Promise.all(
    subscriptions.map(async subscription => {
      const result = await sendPushNotification(subscription, {
        title: "TerraGuard Test Alert",
        body: "Your browser is connected to the TerraGuard emergency alert system.",
        url: "/"
      });

      if (result.expired) {
        removePushSubscription(subscription.endpoint);
      }

      return result;
    })
  );

  res.json({
    success: true,
    attempted: results.length,
    acceptedByPushService: results.filter(result => result.success).length,
    expired: results.filter(result => result.expired).length
  });
});
// ========================================
// REAL GPS-BASED EMERGENCY BROADCAST
// ========================================

function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const earthRadius = 6371000;

  const toRadians = value => value * Math.PI / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
    Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return earthRadius * 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}

router.post("/communication/broadcast", async (req, res) => {
  try {
    if (!isPushConfigured) {
      return res.status(503).json({
        error: "Web Push is not configured. Check backend/.env."
      });
    }

    // Use the latest REAL ESP32 reading only
    const latest = readings.find(
      reading => reading.source === "device"
    );

    if (!latest || !latest.gps?.valid) {
      return res.status(400).json({
        error: "No valid GPS location is available from the real sensor device."
      });
    }

    const hazardLatitude = latest.gps.latitude;
    const hazardLongitude = latest.gps.longitude;

    if (
      !Number.isFinite(hazardLatitude) ||
      !Number.isFinite(hazardLongitude)
    ) {
      return res.status(400).json({
        error: "The sensor GPS coordinates are invalid."
      });
    }

    // Do not broadcast using stale sensor readings
    const readingAgeSeconds =
      (Date.now() - Date.parse(latest.receivedAt)) / 1000;

    if (
      !Number.isFinite(readingAgeSeconds) ||
      readingAgeSeconds > staleAfter
    ) {
      return res.status(400).json({
        error: "The latest sensor reading is stale. Broadcast cancelled."
      });
    }

    const radiusMeters = 500;

    // Demonstration alert messages
    const alertMessages = {
      watch:
        "Rainfall or soil conditions are changing near your area. Stay alert, avoid unnecessary travel near steep slopes, and follow official updates.",

      warning:
        "Possible slope instability has been detected near your area. Stay away from vulnerable slopes and unstable ground. Prepare to move to a safer location.",

      critical:
        "Critical ground activity has been detected. Leave the danger zone immediately and move to a designated safe location using a safe route. Follow local emergency instructions."
    };

    const level = String(req.body.level || "warning").toLowerCase();

    if (!alertMessages[level]) {
      return res.status(400).json({
        error: "Invalid alert level. Use watch, warning, or critical."
      });
    }

    const message = alertMessages[level];

    // Get residents who have consented and have a saved location
    const eligibleResidents = getEligibleResidents();

    // Only target residents with recent, reasonably accurate GPS
    const now = Date.now();

    const nearbyResidents = eligibleResidents.filter(resident => {
      const location = resident.latestLocation;

      if (!location || !resident.pushSubscription) {
        return false;
      }

      const locationAge =
        now - Date.parse(location.updatedAt);

      if (
        !Number.isFinite(locationAge) ||
        locationAge > 5 * 60 * 1000
      ) {
        return false;
      }

      if (
        !Number.isFinite(location.accuracy) ||
        location.accuracy > 100
      ) {
        return false;
      }

      const distance = calculateDistanceMeters(
        hazardLatitude,
        hazardLongitude,
        location.latitude,
        location.longitude
      );

      return distance <= radiusMeters;
    });

    if (nearbyResidents.length === 0) {
      return res.status(404).json({
        error: "No eligible residents with recent GPS locations were found within 500 metres.",
        attempted: 0,
        radiusMeters
      });
    }

    // Send alerts only to nearby residents
    const results = await Promise.all(
      nearbyResidents.map(async resident => {
        return await sendPushNotification(
          resident.pushSubscription,
          {
            title: `TERRAGUARD ${level.toUpperCase()} ALERT`,
            body: message,
            level,
            url: "/"
          }
        );
      })
    );

    const attempted = results.length;
    const acceptedByPushService =
      results.filter(result => result.success).length;
    const expired =
      results.filter(result => result.expired).length;
    const failed = attempted - acceptedByPushService;

    const broadcast = createBroadcast({
      message,
      location: {
        latitude: hazardLatitude,
        longitude: hazardLongitude
      },
      radiusMeters,
      attempted,
      delivered: acceptedByPushService,
      failed,
      expired
    });

    addEvent(
      "geofence_broadcast",
      `${level.toUpperCase()} alert processed for ${attempted} nearby resident(s).`,
      "system"
    );

    return res.status(201).json({
      success: true,
      message: "Nearby resident broadcast processed.",
      level,
      radiusMeters,
      attempted,
      acceptedByPushService,
      failed,
      expired,
      broadcast
    });

  } catch (error) {
    console.error("GPS broadcast error:", error);

    return res.status(500).json({
      error: "Unable to process GPS-based emergency broadcast."
    });
  }
});

export default router;
