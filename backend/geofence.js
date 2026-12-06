
const MAX_LOCATION_AGE_MS = 5 * 60 * 1000; // 5 minutes
const MAX_LOCATION_ACCURACY_METERS = 50;

export function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const earthRadius = 6371000;

  const toRadians = value => (value * Math.PI) / 180;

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

export function isLocationUsable(resident) {
  if (!resident?.locationConsent) return false;

  const location = resident.latestLocation;

  if (!location) return false;

  if (
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    !Number.isFinite(location.accuracy)
  ) {
    return false;
  }

  if (
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    return false;
  }

  if (location.accuracy > MAX_LOCATION_ACCURACY_METERS) {
    return false;
  }

  const age = Date.now() - new Date(location.updatedAt).getTime();

  if (!Number.isFinite(age) || age < 0 || age > MAX_LOCATION_AGE_MS) {
    return false;
  }

  return true;
}

export function isResidentInsideGeofence(
  resident,
  hazardLocation,
  radiusMeters
) {
  if (!isLocationUsable(resident)) return false;

  if (
    !Number.isFinite(hazardLocation?.latitude) ||
    !Number.isFinite(hazardLocation?.longitude) ||
    !Number.isFinite(radiusMeters) ||
    radiusMeters <= 0
  ) {
    return false;
  }

  const location = resident.latestLocation;

  const distance = calculateDistanceMeters(
    hazardLocation.latitude,
    hazardLocation.longitude,
    location.latitude,
    location.longitude
  );

  return distance <= radiusMeters;
}
