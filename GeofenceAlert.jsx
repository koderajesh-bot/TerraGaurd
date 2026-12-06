
import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, MapPin, LocateFixed, AlertTriangle } from 'lucide-react';

const CENTER_LAT = Number(import.meta.env.VITE_DANGER_LAT);
const CENTER_LNG = Number(import.meta.env.VITE_DANGER_LNG);
const RADIUS = Number(import.meta.env.VITE_GEOFENCE_RADIUS_METERS || 2);
const LABEL = import.meta.env.VITE_DANGER_LABEL || 'Landslide Monitoring Station';

const configured =
  Number.isFinite(CENTER_LAT) &&
  Number.isFinite(CENTER_LNG) &&
  CENTER_LAT >= -90 &&
  CENTER_LAT <= 90 &&
  CENTER_LNG >= -180 &&
  CENTER_LNG <= 180;

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = value => value * Math.PI / 180;
  const earthRadius = 6371000;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
    Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) ** 2;

  return 2 * earthRadius * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}

export default function GeofenceAlert({ risk, latest }) {
  const [watching, setWatching] = useState(false);
  const [location, setLocation] = useState(null);
  const [message, setMessage] = useState('Location monitoring is not started.');
  const [permission, setPermission] = useState('default');

  const watchId = useRef(null);
  const registration = useRef(null);
  const alertActive = useRef(false);
  const riskRef = useRef(risk);
const latestRef = useRef(latest);

useEffect(() => {
  riskRef.current = risk;
  latestRef.current = latest;
}, [risk, latest]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js')
      .then(reg => {
        registration.current = reg;
      })
      .catch(error => {
        console.error('Service worker registration failed:', error);
      });

    return () => {
      if (watchId.current !== null) {
        navigator.geolocation?.clearWatch(watchId.current);
      }
    };
  }, []);

  const stopMonitoring = () => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }

    setWatching(false);
    setMessage('Location monitoring stopped.');
    alertActive.current = false;
  };

  const startMonitoring = async () => {
    if (!configured) {
      setMessage('Configure the monitoring station coordinates in frontend/.env.local first.');
      return;
    }

    if (!window.isSecureContext) {
      setMessage('Location access requires HTTPS or localhost.');
      return;
    }

    if (!navigator.geolocation) {
      setMessage('Geolocation is not supported by this browser.');
      return;
    }

    if (!('Notification' in window)) {
      setMessage('This browser does not support notifications.');
      return;
    }

    const permissionResult = await Notification.requestPermission();
    setPermission(permissionResult);

    if (permissionResult !== 'granted') {
      setMessage('Please allow browser notifications to receive alerts.');
      return;
    }

    try {
      if (!registration.current) {
        registration.current = await navigator.serviceWorker.ready;
      }
    } catch {
      setMessage('Notification service is unavailable. Check the service worker.');
      return;
    }

    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
    }

    setMessage('Waiting for an accurate GPS location...');
    setWatching(true);

    watchId.current = navigator.geolocation.watchPosition(
      position => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracy = position.coords.accuracy;

        const distance = distanceMeters(
          lat,
          lng,
          CENTER_LAT,
          CENTER_LNG
        );

        setLocation({ distance, accuracy });

        // Conservative test: the reported accuracy circle must fit
        // entirely inside the configured geofence.
        const definitelyInside = distance + accuracy <= RADIUS;
        const definitelyOutside = distance - accuracy > RADIUS;

        if (!definitelyInside) {
          alertActive.current = false;

          if (definitelyOutside) {
            setMessage(
              `Outside the ${RADIUS} m alert zone. Distance: ${distance.toFixed(2)} m.`
            );
          } else {
            setMessage(
              `Location uncertain. GPS accuracy ±${accuracy.toFixed(1)} m; cannot confirm entry into the ${RADIUS} m zone.`
            );
          }

          return;
        }

        const currentRisk = riskRef.current;
const currentLatest = latestRef.current;

const realDeviceData =
  currentLatest?.source === 'device' &&
  currentRisk?.level !== 'neutral';

if (
  !realDeviceData ||
  !['warning', 'danger'].includes(currentRisk?.level)
) {
          setMessage('Inside the geofence, but no active real-device warning is available.');
          alertActive.current = false;
          return;
        }

        setMessage(
          `Inside the ${RADIUS} m danger zone. Risk status: ${currentRisk.label}.`
        );

        if (!alertActive.current) {
          alertActive.current = true;

          registration.current?.showNotification(
            currentRisk.level === 'danger'
              ? 'LANDSLIDE EMERGENCY WARNING'
              : 'LANDSLIDE WARNING',
            {
              body:
                `You are within ${RADIUS} metres of ${LABEL}. ` +
                `${currentRisk.desc} Move away from the slope and follow local authority instructions.`,
              tag: 'terraguard-geofence-warning',
              renotify: true
            }
          );
        }
      },
      error => {
        const errors = {
          1: 'Location permission denied. Allow location access in browser settings.',
          2: 'Your current location is unavailable.',
          3: 'Location request timed out. Try again outdoors.'
        };

        setMessage(errors[error.code] || 'Unable to obtain your location.');
        setWatching(false);
        watchId.current = null;
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000
      }
    );
  };

  return (
    <section className="panel geofence-panel">
      <div className="panel-heading">
        <div>
          <h2><MapPin size={17} /> Nearby danger-zone notifications</h2>
          <p>Browser GPS geofence · {RADIUS} metre radius</p>
        </div>
        <span className={`geofence-status ${watching ? 'active' : ''}`}>
          {watching ? 'MONITORING' : 'STOPPED'}
        </span>
      </div>

      <div className="geofence-details">
        <div>
          <span>Monitoring location</span>
          <strong>{LABEL}</strong>
        </div>
        <div>
          <span>Alert radius</span>
          <strong>{RADIUS} metres</strong>
        </div>
        <div>
          <span>Current distance</span>
          <strong>
            {location ? `${location.distance.toFixed(2)} m` : 'Waiting for GPS'}
          </strong>
        </div>
        <div>
          <span>GPS accuracy</span>
          <strong>
            {location ? `±${location.accuracy.toFixed(1)} m` : 'Not available'}
          </strong>
        </div>
      </div>

      <div className="geofence-message">
        <AlertTriangle size={17} />
        <span>{message}</span>
      </div>

      <div className="geofence-actions">
        {!watching ? (
          <button className="primary-button" onClick={startMonitoring}>
            <LocateFixed size={16} />
            Enable location alerts
          </button>
        ) : (
          <button className="secondary-button" onClick={stopMonitoring}>
            <BellOff size={16} />
            Stop monitoring
          </button>
        )}
        <span>
          <Bell size={14} />
          Notification permission: {permission}
        </span>
      </div>

      <p className="geofence-disclaimer">
        Educational prototype. GPS accuracy may be insufficient to verify a
        2-metre boundary. This is not a certified emergency warning system.
      </p>
    </section>
  );
}
