/*
  TerraGuard - ESP32 Dev Module integration template
  Sensors: DHT22, capacitive soil moisture, rain module, vibration module,
           MPU6050 and UART GPS (common NEO-6M configuration).

  Install through Arduino Library Manager:
    - ArduinoJson (6.x or 7.x)
    - DHT sensor library by Adafruit
    - Adafruit Unified Sensor
    - Adafruit MPU6050
    - TinyGPSPlus

  IMPORTANT: confirm your exact module pin labels and voltage requirements.
  This is a prototype template; calibrate analogue sensors before interpreting them.
*/
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <DHT.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <TinyGPSPlus.h>

// ---- EDIT THESE THREE VALUES BEFORE UPLOADING ----
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* API_URL = "http://192.168.1.100:4000/api/sensors"; // computer LAN IP
const char* DEVICE_ID = "esp32-slope-01";

// Suggested pins for a common ESP32 Dev Module. Confirm module pinouts.
constexpr int DHT_PIN = 4;
constexpr int SOIL_PIN = 34;       // analog output; input-only ADC pin
constexpr int RAIN_PIN = 27;       // digital output
constexpr int VIBRATION_PIN = 26;  // digital output (e.g. SW-420 module)
constexpr int I2C_SDA = 21;
constexpr int I2C_SCL = 22;
constexpr int GPS_RX_PIN = 16;     // connect GPS TX -> ESP32 RX2
constexpr int GPS_TX_PIN = 17;     // connect GPS RX <- ESP32 TX2
constexpr uint32_t GPS_BAUD = 9600;
constexpr unsigned long SEND_INTERVAL_MS = 10000;

// Calibrate these raw ADC values using your own sensor and soil.
constexpr int SOIL_DRY_RAW = 3200;
constexpr int SOIL_WET_RAW = 1400;
// Change these if your module's digital output logic is reversed.
constexpr int RAIN_ACTIVE_LEVEL = LOW;
constexpr int VIBRATION_ACTIVE_LEVEL = HIGH;

DHT dht(DHT_PIN, DHT22);
Adafruit_MPU6050 mpu;
TinyGPSPlus gps;
HardwareSerial GPSSerial(2);
bool mpuAvailable = false;
bool vibrationSeenSinceSend = false;
unsigned long lastSend = 0;

void pollGPS() {
  while (GPSSerial.available()) gps.encode(GPSSerial.read());
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.printf("Connecting to Wi-Fi: %s\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long started = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - started < 15000) {
    pollGPS();
    delay(250);
    Serial.print('.');
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi connected. ESP32 IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi unavailable. Will retry automatically.");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(RAIN_PIN, INPUT);
  pinMode(VIBRATION_PIN, INPUT);
  analogReadResolution(12);
  dht.begin();
  Wire.begin(I2C_SDA, I2C_SCL);
  mpuAvailable = mpu.begin();
  if (mpuAvailable) {
    mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
    mpu.setGyroRange(MPU6050_RANGE_500_DEG);
    mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);
    Serial.println("MPU6050 found.");
  } else Serial.println("MPU6050 not detected; tilt will be null.");
  GPSSerial.begin(GPS_BAUD, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  Serial.println("GPS UART started. Waiting for satellite fix...");
  connectWiFi();
}

void loop() {
  pollGPS();
  if (digitalRead(VIBRATION_PIN) == VIBRATION_ACTIVE_LEVEL) vibrationSeenSinceSend = true;
  connectWiFi();
  if (millis() - lastSend < SEND_INTERVAL_MS) { delay(20); return; }
  lastSend = millis();

  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  bool dhtOk = !isnan(temperature) && !isnan(humidity);

  int rawSoil = analogRead(SOIL_PIN);
  float soilPct = constrain((float)(SOIL_DRY_RAW - rawSoil) * 100.0f / (SOIL_DRY_RAW - SOIL_WET_RAW), 0.0f, 100.0f);
  bool soilOk = rawSoil >= 0 && rawSoil <= 4095;
  bool rainDetected = digitalRead(RAIN_PIN) == RAIN_ACTIVE_LEVEL;
  bool vibrationDetected = vibrationSeenSinceSend;
  vibrationSeenSinceSend = false;

  float tiltDeg = NAN;
  bool tiltOk = false;
  if (mpuAvailable) {
    sensors_event_t accel, gyro, temp;
    mpu.getEvent(&accel, &gyro, &temp);
    tiltDeg = atan2(accel.acceleration.x, accel.acceleration.z) * 180.0f / PI;
    tiltOk = isfinite(tiltDeg);
  }

  bool gpsValid = gps.location.isValid() && gps.location.age() < 10000;
  Serial.printf("DHT:%s soilRaw:%d rain:%s vibration:%s GPS:%s WiFi:%s\n",
    dhtOk ? "OK" : "ERR", rawSoil, rainDetected ? "WET" : "DRY",
    vibrationDetected ? "YES" : "NO", gpsValid ? "FIX" : "NO-FIX",
    WiFi.status() == WL_CONNECTED ? "ON" : "OFF");

  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Upload skipped: Wi-Fi unavailable.");
    return;
  }

  StaticJsonDocument<1024> doc;
  doc["deviceId"] = DEVICE_ID;
  doc["source"] = "device";
  // Omit timestamp: backend records its own receive time.

  JsonObject s = doc.createNestedObject("sensors");
  if (dhtOk) { s["temperatureC"] = temperature; s["humidityPct"] = humidity; }
  else { s["temperatureC"] = nullptr; s["humidityPct"] = nullptr; }
  if (soilOk) s["soilMoisturePct"] = soilPct; else s["soilMoisturePct"] = nullptr;
  s["rainDetected"] = rainDetected;
  if (tiltOk) s["tiltDeg"] = tiltDeg; else s["tiltDeg"] = nullptr;
  s["vibrationDetected"] = vibrationDetected;

  JsonObject g = doc.createNestedObject("gps");
  g["valid"] = gpsValid;
  if (gpsValid) {
    g["latitude"] = gps.location.lat();
    g["longitude"] = gps.location.lng();
    if (gps.satellites.isValid()) g["satellites"] = gps.satellites.value();
    else g["satellites"] = nullptr;
  } else {
    g["latitude"] = nullptr;
    g["longitude"] = nullptr;
    g["satellites"] = gps.satellites.isValid() ? gps.satellites.value() : 0;
  }

  JsonObject h = doc.createNestedObject("health");
  h["temperature"] = dhtOk ? "ok" : "fault";
  h["humidity"] = dhtOk ? "ok" : "fault";
  h["soilMoisture"] = soilOk ? "ok" : "unknown";
  h["rain"] = "ok";
  h["tilt"] = tiltOk ? "ok" : "unknown";
  h["vibration"] = "ok";
  h["gps"] = gpsValid ? "ok" : "unknown";
  h["wifi"] = "ok";

  String body;
  serializeJson(doc, body);
  HTTPClient http;
  http.setTimeout(5000);
  http.begin(API_URL);
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body);
  Serial.printf("POST result: %d\n", code);
  if (code > 0) Serial.println(http.getString());
  else Serial.printf("HTTP request failed: %s\n", http.errorToString(code).c_str());
  http.end();
}
