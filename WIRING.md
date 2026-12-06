# Wiring notes for ESP32 Dev Module

**Read before connecting anything.** This is a proposed pin map for a common ESP32 Dev Module; confirm the labels and pinout printed on your actual modules. Use a common GND. ESP32 GPIO/ADC inputs are 3.3 V logic: never feed a 5 V output directly into an ESP32 pin. Power each module according to its datasheet and verify its output voltage.

| Component | Module pin | ESP32 pin | Notes |
|---|---|---:|---|
| DHT22 | DATA | GPIO 4 | Bare DHT22 may need a pull-up resistor; many modules include one |
| Capacitive soil sensor | AO | GPIO 34 | Analog input; calibrate dry/wet raw values |
| Rain/wetness module | DO | GPIO 27 | Firmware assumes LOW means wet; change constant if reversed |
| Vibration module (e.g. SW-420) | DO | GPIO 26 | Firmware assumes HIGH means vibration; verify module output logic |
| MPU6050 | SDA | GPIO 21 | I²C |
| MPU6050 | SCL | GPIO 22 | I²C |
| GPS UART | TX | GPIO 16 (ESP32 RX2) | Common NEO-6M default baud is 9600; confirm your module |
| GPS UART | RX | GPIO 17 (ESP32 TX2) | GPS RX is optional if only receiving coordinates |
| All modules | GND | GND | Common ground required |

## Tomorrow's setup checklist
1. Connect the computer and ESP32 to the same Wi-Fi network.
2. In `firmware/esp32_sensor_template.ino`, enter the Wi-Fi name/password and replace `192.168.1.100` with the computer's local IPv4 address. Do not use `localhost` in the ESP32 URL.
3. Install Arduino libraries: ArduinoJson, DHT sensor library by Adafruit, Adafruit Unified Sensor, Adafruit MPU6050, and TinyGPSPlus.
4. Select **ESP32 Dev Module** in Arduino IDE, choose the correct COM port, upload, and open Serial Monitor at 115200 baud.
5. Start backend and frontend. Open Settings in the website; wait for a fresh device reading.

## Calibration and limitations
- Soil moisture conversion uses placeholder raw values. Calibrate using the actual sensor in dry and wet soil.
- Rain and vibration modules report a digital state, not calibrated rainfall or vibration magnitude.
- MPU6050 tilt is a simple accelerometer-derived angle and is not a validated slope-displacement measurement.
- GPS needs an outdoor view of the sky and may take time to obtain a fix. Until then the dashboard displays no fix.
- The firmware is a starting template; module variants, active logic, GPS baud and pinouts may differ. Verify each sensor separately before connecting all of them.
- This educational prototype is not a validated landslide forecasting or public-safety warning system.
