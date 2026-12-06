# REST API

Base URL: `http://localhost:4000/api` (frontend uses Vite proxy at `/api`).

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | API health and uptime |
| GET | `/sensors/latest` | Latest reading, status, age |
| GET | `/sensors/history?limit=100` | Recent readings |
| GET | `/events?limit=100` | Recent event log |
| POST | `/sensors` | Accept a device reading |
| POST | `/demo/sample` | Generate clearly labelled synthetic sample |
| POST | `/demo/clear` | Remove simulated readings/events |

## Device payload
```json
{
  "deviceId": "esp32-slope-01",
  "source": "device",
  "timestamp": "2026-10-16T07:00:00.000Z",
  "sensors": {
    "temperatureC": 24.8,
    "humidityPct": 67,
    "soilMoisturePct": 42,
    "rainDetected": false,
    "tiltDeg": 1.2,
    "vibrationDetected": false
  },
  "gps": { "valid": true, "latitude": 16.5062, "longitude": 80.6480, "satellites": 7 },
  "health": {
    "temperature": "ok",
    "humidity": "ok",
    "soilMoisture": "ok",
    "rain": "ok",
    "tilt": "ok",
    "vibration": "ok",
    "gps": "ok",
    "wifi": "ok"
  }
}
```
Any missing sensor measurement should be `null` or omitted; do not substitute a made-up number. `POST /sensors` rejects malformed data with HTTP 400. Simulated data must be created through `/demo/sample`, not posted as device data.

PowerShell:
```powershell
Invoke-RestMethod http://localhost:4000/api/health
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/demo/sample -ContentType "application/json" -Body "{}"
Invoke-RestMethod http://localhost:4000/api/sensors/latest
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/demo/clear -ContentType "application/json" -Body "{}"
```

Data is stored in process memory only and resets when Node restarts. This prototype does not include authentication or internet-facing security; keep it on a trusted local network.

GPS is optional. If no satellite fix is available, send `gps.valid: false` and null coordinates. Vibration is optional and is represented as a boolean when using a digital vibration module.
