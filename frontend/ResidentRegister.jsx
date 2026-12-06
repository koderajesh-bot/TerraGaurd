
import React, { useState } from "react";

const API = "/api";

const pageStyle = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  padding: "24px",
  background: "linear-gradient(135deg, #edf7ef, #f8fbf8)",
  fontFamily: "inherit",
  color: "#245b38"
};

const cardStyle = {
  width: "100%",
  maxWidth: "460px",
  padding: "30px",
  borderRadius: "20px",
  background: "rgba(255,255,255,0.9)",
  border: "1px solid #dcebe0",
  boxShadow: "0 16px 45px rgba(39,90,54,0.10)"
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "13px",
  border: "1px solid #d5e5d9",
  borderRadius: "10px",
  marginTop: "8px",
  fontSize: "15px"
};

const buttonStyle = {
  width: "100%",
  padding: "14px",
  border: "none",
  borderRadius: "10px",
  background: "#347c4c",
  color: "white",
  fontWeight: 700,
  fontSize: "14px",
  cursor: "pointer",
  marginTop: "18px"
};

function decodeVapidKey(base64String) {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const raw = window.atob(base64);

  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

export default function ResidentRegister() {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [residentId, setResidentId] = useState("");
  const [registered, setRegistered] = useState(false);
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function registerResident(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      setError("Enter your phone number with country code, for example +919876543210.");
      return;
    }

    // Demo-only OTP. No SMS is sent.
    if (otp !== "123456") {
      setError("Incorrect demo OTP. Use 123456.");
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(`${API}/residents/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Registration failed.");
      }

      setResidentId(result.residentId);
      setRegistered(true);
      setMessage("Demo registration successful. Now enable location and notifications.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function getCurrentLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser."));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        position => resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        }),
        () => reject(new Error("Location permission denied or unavailable.")),
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0
        }
      );
    });
  }

  async function updateLocation() {
    const location = await getCurrentLocation();

    const response = await fetch(
      `${API}/residents/${residentId}/location`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(location)
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to save location.");
    }

    setLocationEnabled(true);

    return location;
  }

  async function enableEmergencyAlerts() {
  setBusy(true);
  setError("");
  setMessage("");

  let locationGranted = false;
  let notificationGranted = false;

  // Helper to save resident consent in the backend.
  async function saveConsent(locationConsent, pushConsent) {
    const response = await fetch(
      `${API}/residents/${residentId}/consent`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationConsent,
          pushConsent
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to save consent.");
    }
  }

  try {
    // STEP 1: Request and save location consent first.
    try {
      await saveConsent(true, false);

      // This function obtains and uploads the resident's GPS location.
      await updateLocation();

      locationGranted = true;
    } catch (err) {
      await saveConsent(false, false);
      setMessage("Location unavailable: " + err.message);
    }

    // STEP 2: Request browser notification permission.
    if (!("Notification" in window)) {
      throw new Error("This browser does not support notifications.");
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      throw new Error("Please allow browser notifications to receive alerts.");
    }

    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error("This browser does not support Web Push.");
    }

    // STEP 3: Get the server's VAPID public key.
    const keyResponse = await fetch(
      `${API}/communication/push/public-key`
    );

    const keyResult = await keyResponse.json();

    if (!keyResponse.ok || !keyResult.configured || !keyResult.publicKey) {
      throw new Error("Web Push is not configured on the server.");
    }

    // STEP 4: Register the existing service worker.
    const registration = await navigator.serviceWorker.register("/sw.js");

    await navigator.serviceWorker.ready;

    // STEP 5: Save push consent BEFORE saving the subscription.
    await saveConsent(locationGranted, true);

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(keyResult.publicKey)
      });
    }

    // STEP 6: Save the subscription against this resident.
    const response = await fetch(
      `${API}/residents/${residentId}/push/subscribe`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON()
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to save push subscription.");
    }

    notificationGranted = true;
    setPushEnabled(true);

    // STEP 7: Save the final consent states.
    await saveConsent(locationGranted, notificationGranted);

    setMessage(
      locationGranted
        ? "Registration complete! Your phone has joined the TerraGuard alert network."
        : "Notifications enabled. Please refresh your location to receive nearby alerts."
    );

  } catch (err) {
    // Roll back consent if push setup was unsuccessful.
    try {
      await saveConsent(locationGranted, false);
    } catch (consentError) {
      console.error("Unable to update consent:", consentError);
    }

    setPushEnabled(false);
    setError(err.message);

  } finally {
    setBusy(false);
  }
}
  async function refreshLocation() {
    setBusy(true);
    setError("");

    try {
      await updateLocation();
      setMessage("Your latest phone GPS location has been updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={pageStyle}>
      <section style={cardStyle}>
        <div style={{ textAlign: "center", marginBottom: "25px" }}>
          <div style={{ fontSize: "34px" }}>⛰️</div>
          <h1 style={{ margin: "10px 0 5px", fontSize: "25px" }}>
            TerraGuard
          </h1>
          <p style={{ margin: 0, color: "#718678", fontSize: "13px" }}>
            COMMUNITY EMERGENCY ALERT NETWORK
          </p>
        </div>

        {!registered ? (
          <form onSubmit={registerResident}>
            <h2 style={{ fontSize: "19px" }}>Resident Registration</h2>

            <p style={{ color: "#718678", fontSize: "13px", lineHeight: 1.6 }}>
              Register your phone to receive nearby landslide monitoring
              alerts through browser notifications.
            </p>

            <label>
              Phone number with country code
              <input
                style={inputStyle}
                type="tel"
                placeholder="+919876543210"
                value={phone}
                onChange={event => setPhone(event.target.value)}
                required
              />
            </label>

            <label style={{ display: "block", marginTop: "18px" }}>
              Demo OTP
              <input
                style={inputStyle}
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 123456"
                value={otp}
                onChange={event => setOtp(event.target.value)}
                required
              />
            </label>

            <div style={{
              marginTop: "12px",
              padding: "11px",
              background: "#f0f7f1",
              borderRadius: "9px",
              fontSize: "12px",
              color: "#54735d"
            }}>
              College demonstration: use OTP <strong>123456</strong>.
              No SMS is sent and no real phone verification takes place.
            </div>

            <button style={buttonStyle} disabled={busy}>
              {busy ? "Registering..." : "Register"}
            </button>
          </form>
        ) : (
          <div>
            <h2 style={{ fontSize: "19px" }}>
              Enable Emergency Alerts
            </h2>

            <p style={{ color: "#718678", fontSize: "13px", lineHeight: 1.6 }}>
              Allow location access and browser notifications so the
              system can identify whether your latest location is near
              the monitored hazard zone.
            </p>

            <div style={{
              padding: "14px",
              border: "1px solid #dcebe0",
              borderRadius: "10px",
              marginTop: "18px",
              lineHeight: 1.9,
              fontSize: "13px"
            }}>
              <div>
                {locationEnabled ? "✓" : "○"} Phone GPS location
              </div>
              <div>
                {pushEnabled ? "✓" : "○"} Browser push notifications
              </div>
            </div>

            <button
              style={buttonStyle}
              onClick={enableEmergencyAlerts}
              disabled={busy}
            >
              {busy ? "Setting up..." : "Enable Location & Notifications"}
            </button>

            <button
              style={{
                ...buttonStyle,
                background: "#eaf3ec",
                color: "#347c4c",
                marginTop: "10px"
              }}
              onClick={refreshLocation}
              disabled={busy}
            >
              Refresh My GPS Location
            </button>

            <p style={{
              fontSize: "11px",
              color: "#718678",
              marginTop: "15px",
              lineHeight: 1.6
            }}>
              Your location is used for nearby alert eligibility.
              You can withdraw consent by disabling location or notification
              permissions in your browser; contact the project administrator
              to clear your stored registration.
            </p>
          </div>
        )}

        {message && (
          <div style={{
            marginTop: "16px",
            padding: "12px",
            background: "#edf7ef",
            borderRadius: "9px",
            color: "#286b43",
            fontSize: "13px"
          }}>
            {message}
          </div>
        )}

        {error && (
          <div style={{
            marginTop: "16px",
            padding: "12px",
            background: "#fff0ef",
            borderRadius: "9px",
            color: "#a43e35",
            fontSize: "13px"
          }}>
            {error}
          </div>
        )}

        <p style={{
          textAlign: "center",
          fontSize: "11px",
          color: "#91a095",
          marginTop: "25px"
        }}>
          TerraGuard Educational IoT Prototype · Not an official emergency service
        </p>
      </section>
    </main>
  );
}
