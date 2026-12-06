# IoT-Based Self-Diagnosing System for Landslide Risk Assessment

A beginner-friendly full-stack prototype combining environmental monitoring with monitoring-node diagnostics. It is an educational prototype, **not** a validated landslide predictor or certified public-safety warning system.

## What is included
- React + Vite responsive light dashboard (Overview, Sensor Data, Diagnostics, Event History, Settings).
- Express REST API with in-memory readings/events.
- Clearly labelled synthetic demo mode and clear-demo action.
- Sensor validation, stale-data/offline status, simple repeated-value diagnostic.
- ESP32 Arduino firmware template with configurable pins and no fabricated missing readings.
- Wiring, API, project plan, and troubleshooting documentation.

## Requirements
- Windows 10/11
- Node.js LTS (includes npm): https://nodejs.org/
- VS Code: https://code.visualstudio.com/
- Internet is needed only to download dependencies during setup. No paid API, cloud service, Docker, or database is required.

## 1. Extract and open
1. Extract `landslide_fullstack_ui_backend_project.zip`.
2. Open the extracted folder in VS Code: **File → Open Folder**.
3. Open **Terminal → New Terminal**.

## 2. Start the backend
In the first PowerShell terminal:
```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```
The backend listens on `http://localhost:4000`. Leave this terminal running.

## 3. Start the frontend
Open a **second** VS Code terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open the local URL printed by Vite, usually `http://localhost:5173`.

## 4. Test it
- The dashboard initially shows **Awaiting data** when no measurements have arrived.
- Click **Generate demo sample** to inject synthetic readings. A prominent simulation warning will appear.
- Click **Clear demo data** to remove the demo readings. With no real device data, the dashboard returns to **Awaiting data**.
- Test backend health in PowerShell:
```powershell
Invoke-RestMethod http://localhost:4000/api/health
```
- Generate a demo reading:
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/demo/sample -ContentType "application/json" -Body "{}"
```
- Clear demo data:
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/demo/clear -ContentType "application/json" -Body "{}"
```

## 5. Send a test payload
PowerShell example:
```powershell
$body = @{
  deviceId = "esp32-slope-01"
  source = "device"
  timestamp = (Get-Date).ToUniversalTime().ToString("o")
  sensors = @{
    temperatureC = 24.8
    humidityPct = 67
    soilMoisturePct = 42
    rainDetected = $false
    tiltDeg = 1.2
    vibrationDetected = $false
  }
  gps = @{ valid = $true; latitude = 16.5062; longitude = 80.6480; satellites = 7 }
  health = @{
    temperature = "ok"
    humidity = "ok"
    soilMoisture = "ok"
    rain = "ok"
    tilt = "ok"
    vibration = "ok"
    gps = "ok"
    wifi = "ok"
  }
} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/sensors -ContentType "application/json" -Body $body
```
For a physical ESP32, use `source: "device"` as the firmware does. The backend will distinguish this from demo data.

## 6. Connect the ESP32
Read `docs/WIRING.md` and `firmware/esp32_sensor_template.ino` before wiring. The template is prepared for DHT22, capacitive soil moisture, rain/wetness, digital vibration, MPU6050 and UART GPS. Configure Wi-Fi credentials, the computer's LAN IP, and pins. `localhost` means “this same device”; from an ESP32, it points to the ESP32 itself, not your computer. Find your computer's LAN IPv4 address with `ipconfig`, and ensure both devices are on the same network. Do not commit real Wi-Fi credentials to a public repository.

## Important limitations
- Data/events are held in memory and reset when the backend restarts.
- Soil moisture is not a trustworthy percentage until calibrated for the sensor and soil.
- A rain plate detects surface wetness, not rainfall in mm.
- MPU6050 measurements describe the sensor's own orientation/motion; installation and baseline calibration matter.
- Repeated values may be normal in stable conditions; the app says **possible** stuck reading.
- Rule thresholds are configurable demonstration values, not scientifically validated limits.
- The backend and frontend source are supplied. Dependency installation/build and physical hardware tests must be performed on your machine; they have not been claimed as completed here.

## Physical ESP32 integration
The backend accepts readings at `POST /api/sensors`. The firmware template supports DHT22, capacitive soil moisture, digital rain/wetness, digital vibration, MPU6050 and UART GPS. Follow `docs/WIRING.md` and edit Wi-Fi credentials plus the computer LAN IP before uploading. GPS and vibration are optional fields; uncalibrated values must not be treated as safety predictions. Firmware must still be compiled and tested against the exact modules and pin labels when the hardware is available.
