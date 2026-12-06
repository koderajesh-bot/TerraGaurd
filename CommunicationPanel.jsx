
import React, { useEffect, useState } from "react";
import {
  RadioTower,
  BellRing,
  MapPin,
  Clock,
  Users,
  ShieldAlert,
  QrCode,
  UserPlus
} from "lucide-react";

export default function CommunicationPanel() {
  const [broadcast, setBroadcast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [level, setLevel] = useState("watch");

  const registrationUrl =
    `${window.location.origin}/resident-register`;

  async function loadStatus() {
    try {
      const response = await fetch("/api/communication/status");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load broadcast status.");
      }

      setBroadcast(result.broadcast);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function startBroadcast() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/communication/broadcast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ level })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Broadcast failed.");
      }

      setBroadcast(result.broadcast);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();

    const timer = setInterval(loadStatus, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="panel communication-panel">
      <div className="panel-heading">
        <div>
          <h2>
            <RadioTower size={19} />
            Emergency Communication Network
          </h2>
          <p>
            Resident registration and GPS-based disaster alerts
          </p>
        </div>

        <span className="broadcast-chip">PROTOTYPE</span>
      </div>

      {/* RESIDENT REGISTRATION QR */}
      <div className="resident-qr-section">
        <div className="resident-qr-heading">
          <UserPlus size={20} />
          <div>
            <strong>Resident Registration</strong>
            <span>Scan to join the TerraGuard alert network</span>
          </div>
        </div>

        <div className="resident-qr-code">
  <img
    src={`https://api.qrserver.com/v1/create-qr-code/?size=170x170&data=${encodeURIComponent(registrationUrl)}`}
    alt="Resident registration QR code"
    width="170"
    height="170"
  />
</div>

        <p className="resident-qr-description">
          Residents can scan this QR code to register their phone,
          share their latest location and enable emergency alerts.
        </p>

        <div className="resident-qr-url">
          {registrationUrl}
        </div>
      </div>

      <div className="communication-zone">
        <div className="communication-zone-icon">
          <RadioTower size={27} />
        </div>

        <div>
          <strong>500-Metre Alert Zone</strong>
          <span>
            Around the latest valid ESP32 hazard GPS location
          </span>
        </div>
      </div>

      {/* ALERT LEVEL SELECTION */}
      <div className="broadcast-level-section">
        <label htmlFor="broadcast-level">Emergency alert level</label>

        <select
          id="broadcast-level"
          value={level}
          onChange={event => setLevel(event.target.value)}
          disabled={loading}
        >
          <option value="watch">Watch — Advisory</option>
          <option value="warning">Warning — Prepare</option>
          <option value="critical">Critical — Urgent</option>
        </select>
      </div>

      <button
        className="primary-button broadcast-button"
        onClick={startBroadcast}
        disabled={loading}
      >
        <BellRing size={17} />
        {loading ? "Sending alerts..." : "Send Nearby Emergency Alert"}
      </button>

      {error && (
        <div className="broadcast-error">
          {error}
        </div>
      )}

      {broadcast && (
        <div className="broadcast-result">
          <div className="broadcast-result-heading">
            <ShieldAlert size={20} />
            <strong>{broadcast.title}</strong>
            <span className="broadcast-chip">
              {broadcast.status}
            </span>
          </div>

          <p className="broadcast-message">
            {broadcast.message}
          </p>

          <div className="broadcast-stats">
            <div>
              <Users size={17} />
              <strong>{broadcast.attempted ?? 0}</strong>
              <span>Attempted</span>
            </div>

            <div>
              <BellRing size={17} />
              <strong>{broadcast.delivered ?? 0}</strong>
              <span>Push accepted</span>
            </div>

            <div>
              <MapPin size={17} />
              <strong>{broadcast.radiusMeters ?? 500} m</strong>
              <span>Alert radius</span>
            </div>

            <div>
              <Clock size={17} />
              <strong>
                {broadcast.timestamp
                  ? new Date(broadcast.timestamp).toLocaleTimeString()
                  : "—"}
              </strong>
              <span>Broadcast time</span>
            </div>
          </div>

          <div className="broadcast-disclaimer">
            PROTOTYPE — Push-service acceptance does not confirm that
            a resident received or read the notification. GPS eligibility
            depends on the resident's latest location update.
          </div>
        </div>
      )}

      {!broadcast && (
        <div className="broadcast-empty">
          <QrCode size={23} />
          <span>
            Registration QR is ready. No emergency broadcast has been
            recorded yet.
          </span>
        </div>
      )}
    </section>
  );
}
