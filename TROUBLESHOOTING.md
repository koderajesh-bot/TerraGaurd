# Troubleshooting

- **`npm` is not recognized:** install Node.js LTS from https://nodejs.org/ and restart VS Code.
- **Port 4000 is already in use:** stop the other process or set another `PORT` in `backend/.env`; update the Vite proxy if changing ports.
- **Dashboard says backend offline:** keep backend terminal running; visit `http://localhost:4000/api/health`; inspect terminal errors.
- **Frontend dependency error:** in `frontend`, run `npm install` again; verify internet access for package download.
- **No sensor readings:** this is expected before demo or hardware data. Use Generate demo sample to test.
- **ESP32 cannot connect to server:** use the computer's LAN IPv4 address from `ipconfig`, not `localhost`; same Wi-Fi network, firewall may need a local-network rule.
- **ESP32 HTTP 400:** compare payload with `docs/API.md`; use null for unavailable readings and ensure JSON field names match.
- **Sensor values look wrong:** check wiring, voltage, sensor library, mounting, and calibration. Do not tune thresholds to make a display look convincing.
- **Demo values remain after refresh:** they are stored in backend memory until cleared or the backend restarts.
