
const ALERTS = {
  advisory: {
    level: 1,
    title: "LANDSLIDE ADVISORY",
    message:
      "LANDSLIDE ADVISORY: Ground conditions may be changing near your area. Stay alert, avoid unnecessary travel near steep slopes, and follow official updates."
  },

  warning: {
    level: 2,
    title: "LANDSLIDE WARNING",
    message:
      "LANDSLIDE WARNING: Your area may be at risk. Move away from steep slopes, unstable ground and vulnerable areas. Keep emergency essentials ready and follow evacuation instructions from local authorities."
  },

  emergency: {
    level: 3,
    title: "LANDSLIDE EMERGENCY",
    message:
      "LANDSLIDE EMERGENCY: Leave the danger zone immediately. Move to the designated safe location using a safe route. Do not return until authorities declare the area safe."
  }
};

export function getAlertMessage(type) {
  const alert = ALERTS[type];

  if (!alert) {
    throw new Error("Invalid alert type. Use advisory, warning or emergency.");
  }

  return { ...alert };
}

export function getAvailableAlertTypes() {
  return Object.entries(ALERTS).map(([type, alert]) => ({
    type,
    level: alert.level,
    title: alert.title,
    message: alert.message
  }));
}
