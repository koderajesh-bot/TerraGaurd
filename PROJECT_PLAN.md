# Project plan

## Architecture
```text
DHT22 ─┐
Moisture ─┤
Wetness ──┼─> ESP32 firmware ── Wi-Fi / HTTP POST ──> Express REST API
MPU6050 ──┘                                          │
                                                    ├─ in-memory readings/events
                                                    └─> React + Vite dashboard
                                                         ├─ sensor history
                                                         ├─ self-diagnostics
                                                         └─ illustrative status
```

## Build in stages
1. Start backend and frontend with no hardware; confirm the empty state is honest.
2. Generate synthetic demo samples and test the warning banner and clear action.
3. Test API validation with malformed and incomplete JSON.
4. Connect one sensor at a time and inspect Arduino Serial Monitor.
5. Send a device reading to the backend over the same local Wi-Fi network.
6. Calibrate sensors and document limitations before interpreting field measurements.
7. Consider persistent SQLite storage, secure device authentication, retry buffering and robust sensor diagnostics only after the base prototype works.

## Demonstration risk rules
- Awaiting data / insufficient data when required measurements are absent or stale.
- Warning when soil moisture is at least 65%, wetness is detected, or tilt is at least 2°.
- High when moisture is at least 80%, wetness is detected, and tilt is at least 4° together.
These are software-only demonstration thresholds. They must not be used as real landslide warning thresholds.
