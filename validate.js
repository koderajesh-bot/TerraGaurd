const numericFields = ["temperatureC", "humidityPct", "soilMoisturePct", "tiltDeg"];
export function validatePayload(body) {
  const errors = [];
  if (!body || typeof body !== "object" || Array.isArray(body)) return ["Request body must be a JSON object."];
  if (typeof body.deviceId !== "string" || !body.deviceId.trim()) errors.push("deviceId must be a non-empty string.");
  if (!body.sensors || typeof body.sensors !== "object" || Array.isArray(body.sensors)) errors.push("sensors must be an object.");
  else {
    for (const key of numericFields) {
      const value = body.sensors[key];
      if (value !== undefined && value !== null && (typeof value !== "number" || !Number.isFinite(value))) errors.push(`sensors.${key} must be a finite number or null.`);
    }
    if (body.sensors.rainDetected !== undefined && body.sensors.rainDetected !== null && typeof body.sensors.rainDetected !== "boolean") {
      errors.push("sensors.rainDetected must be boolean or null.");
    }
  }
  if (body.sensors && body.sensors.vibrationDetected !== undefined && body.sensors.vibrationDetected !== null && typeof body.sensors.vibrationDetected !== "boolean") errors.push("sensors.vibrationDetected must be boolean or null.");
  if (body.sensors && body.sensors.vibrationLevel !== undefined && body.sensors.vibrationLevel !== null && (typeof body.sensors.vibrationLevel !== "number" || !Number.isFinite(body.sensors.vibrationLevel))) errors.push("sensors.vibrationLevel must be a finite number or null.");
  if (body.gps !== undefined && body.gps !== null) {
    if (typeof body.gps !== "object" || Array.isArray(body.gps)) errors.push("gps must be an object.");
    else {
      if (body.gps.latitude !== undefined && body.gps.latitude !== null && (typeof body.gps.latitude !== "number" || !Number.isFinite(body.gps.latitude) || body.gps.latitude < -90 || body.gps.latitude > 90)) errors.push("gps.latitude must be between -90 and 90.");
      if (body.gps.longitude !== undefined && body.gps.longitude !== null && (typeof body.gps.longitude !== "number" || !Number.isFinite(body.gps.longitude) || body.gps.longitude < -180 || body.gps.longitude > 180)) errors.push("gps.longitude must be between -180 and 180.");
      if (body.gps.satellites !== undefined && body.gps.satellites !== null && (typeof body.gps.satellites !== "number" || !Number.isFinite(body.gps.satellites) || body.gps.satellites < 0)) errors.push("gps.satellites must be a non-negative number.");
      if (body.gps.valid !== undefined && typeof body.gps.valid !== "boolean") errors.push("gps.valid must be boolean.");
    }
  }
  if (body.source && !["device", "simulated"].includes(body.source)) errors.push("source must be 'device' or 'simulated'.");
  if (body.timestamp && Number.isNaN(Date.parse(body.timestamp))) errors.push("timestamp must be a valid date string.");
  return errors;
}


