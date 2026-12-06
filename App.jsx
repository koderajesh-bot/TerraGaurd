import React, { useCallback, useEffect, useMemo,useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, ChevronRight, CloudRain, Cpu, Gauge, LayoutDashboard, Leaf, Menu, RadioTower, RefreshCw, Settings as SettingsIcon, ShieldCheck, Thermometer, Waves, Wifi, WifiOff, Wind, X, Clock3, Database, CircleHelp,MapPin,ArrowRight,} from 'lucide-react';
import ResidentRegister from './ResidentRegister.jsx';
 import {
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  LineChart,
  AreaChart,
Area,
  Line
} from 'recharts';
import { api } from './services/api';
import CommunicationPanel from './CommunicationPanel.jsx';
import GeofenceAlert from './GeofenceAlert.jsx';

const nav = [
  { id:'overview', label:'Overview', icon:LayoutDashboard },
  { id:'sensors', label:'Sensor data', icon:Activity },
  { id:'diagnostics', label:'Diagnostics', icon:ShieldCheck },
  { id:'events', label:'Event history', icon:Clock3 },
  { id:'settings', label:'Settings', icon:SettingsIcon }
];
const fmt = (v, unit='') => v === null || v === undefined ? '—' : `${v}${unit}`;
const date = v => v ? new Date(v).toLocaleString() : 'No readings yet';
// Sensor graphs displayed on the Overview page
const overviewCharts = [
  {
    key: 'temperature',
    title: 'Temperature',
    unit: '°C',
    color: '#f0a45d'
  },
  {
    key: 'humidity',
    title: 'Humidity',
    unit: '%',
    color: '#60b5e8'
  },
  {
    key: 'moisture',
    title: 'Soil Moisture',
    unit: '%',
    color: '#75c995'
  },
  {
    key: 'tilt',
    title: 'Tilt Angle',
    unit: '°',
    color: '#b79be8'
  },
  {
    key: 'rain',
    title: 'Rain Detection',
    binary: true,
    color: '#55a9df'
  },
  {
    key: 'vibration',
    title: 'Vibration Detection',
    binary: true,
    color: '#e5bd69'
  }
];

function SensorTrendChart({ chart, data }) {
  const hasData = data.some(
    item => item[chart.key] !== null &&
            item[chart.key] !== undefined
  );

  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>{chart.title}</h2>
          <p>
            {chart.binary
              ? 'Detection events over time'
              : `Live measurements · ${chart.unit}`}
          </p>
        </div>
        <span
          className="chart-legend"
          style={{ color: chart.color }}
        >
          <i style={{ background: chart.color }} />
          LIVE
        </span>
      </div>

      {hasData ? (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid
                stroke="	#dce9df"
                strokeDasharray="3 4"
                vertical={false}
              />

              <XAxis
                dataKey="time"
                tick={{ fill: '#52715a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                domain={chart.binary ? [0, 1] : ['auto', 'auto']}
                tickFormatter={
                  chart.binary
                    ? value => value === 1 ? 'Yes' : 'No'
                    : undefined
                }
                tick={{ fill: '#52715a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />

              
<Tooltip
  contentStyle={{
    background: '#ffffff',
    border: '1px solid #d5e8d9',
    borderRadius: 10,
    color: '#174b2a',
    boxShadow: '0 8px 24px rgba(38,91,51,0.12)'
  }}
  formatter={value => [
    chart.binary
      ? Number(value) === 1
        ? 'Detected'
        : 'Not detected'
      : `${value}${chart.unit}`,
    chart.title
  ]}
/>


              <Line
                type={chart.binary ? 'stepAfter' : 'monotone'}
                dataKey={chart.key}
                name={chart.title}
                stroke={chart.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="empty-chart">
          <div className="empty-icon">
            <Activity />
          </div>
          <strong>Awaiting sensor readings</strong>
          <span>Connect the ESP32 to start receiving data.</span>
        </div>
      )}
    </section>
  );
}
function DashboardApp() {
  const [page,setPage] = useState('overview');
  const [mobileOpen,setMobileOpen] = useState(false);
  const [latest,setLatest] = useState(null);
  const [status,setStatus] = useState('awaiting_data');
  const [history,setHistory] = useState([]);
  const [events,setEvents] = useState([]);
  const [backend,setBackend] = useState('checking');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [lastCheck,setLastCheck] = useState(null);
  const [activePopup, setActivePopup] = useState(null);
  const lastPopupKey = useRef("");

  const refresh = useCallback(async () => {
    try {
      const [health, current, hist, ev] = await Promise.all([api.health(),api.latest(),api.history(),api.events()]);
      setBackend(health.ok ? 'online':'offline');
      setLatest(current.data);
      setStatus(current.status);
      setHistory(hist.data || []);
      setEvents(ev.data || []);
      setLastCheck(new Date().toISOString());
      setError('');
    } catch(e) { setBackend('offline'); setError(e.message || 'Cannot reach backend.'); }
  },[]);
  useEffect(() => { refresh(); const timer=setInterval(refresh,5000); return ()=>clearInterval(timer); },[refresh]);
  const runAction = async (action, success) => { setBusy(true); setNotice(''); setError(''); try { await action(); await refresh(); setNotice(success); } catch(e) { setError(e.message); } finally { setBusy(false); } };
  const sensors = latest?.sensors || {};
  const isSim = latest?.source === 'simulated';
  const hasDeviceData = latest?.source === 'device';
  const healthFlags = latest?.health || {};
  const gps = latest?.gps || {};
  const metrics = [
    {key:'temperatureC',label:'Temperature',value:fmt(sensors.temperatureC,'°C'),icon:Thermometer,desc:'DHT22 · ambient air',health:'temperature'},
    {key:'humidityPct',label:'Humidity',value:fmt(sensors.humidityPct,'%'),icon:Wind,desc:'DHT22 · relative humidity',health:'humidity'},
    {key:'soilMoisturePct',label:'Soil moisture',value:fmt(sensors.soilMoisturePct,'%'),icon:Waves,desc:'Capacitive · calibrate',health:'soilMoisture'},
    {key:'tiltDeg',label:'Tilt',value:fmt(sensors.tiltDeg,'°'),icon:Gauge,desc:'MPU6050 · orientation',health:'tilt'},
    {key:'rainDetected',label:'Rain / wetness',value:sensors.rainDetected===null||sensors.rainDetected===undefined?'—':sensors.rainDetected?'Detected':'Not detected',icon:CloudRain,desc:'Wet / dry state',health:'rain'},
    {key:'vibrationDetected',label:'Vibration',value:sensors.vibrationDetected===null||sensors.vibrationDetected===undefined?'—':sensors.vibrationDetected?'Detected':'Not detected',icon:Activity,desc:'Digital vibration module',health:'vibration'},
    {key:'gps',label:'GPS fix',value:gps.valid?'Acquired':'No fix',icon:RadioTower,desc:gps.valid&&gps.latitude!=null&&gps.longitude!=null?`${Number(gps.latitude).toFixed(4)}, ${Number(gps.longitude).toFixed(4)}`:'Waiting for satellite fix',health:'gps'}
  ];
  const risk = useMemo(() => {
    if (!latest || status === 'stale') return {label:latest?'Insufficient data':'Awaiting data',level:'neutral',desc:'No fresh readings available to assess conditions.'};
    if (sensors.soilMoisturePct == null || sensors.rainDetected == null || sensors.tiltDeg == null) return {label:'Insufficient data',level:'neutral',desc:'One or more critical indicators are unavailable.'};
    if (sensors.soilMoisturePct >= 80 && sensors.rainDetected && sensors.tiltDeg >= 4) return {label:'High',level:'danger',desc:'Multiple illustrative thresholds crossed.'};
    if (sensors.soilMoisturePct >= 65 || sensors.rainDetected || sensors.tiltDeg >= 2) return {label:'Warning',level:'warning',desc:'At least one illustrative threshold crossed.'};
    return {label:'Normal',level:'good',desc:'Available readings are below demonstration thresholds.'};
  },[latest,status,sensors]);

// ======================================
// TERRAGUARD WEBSITE-SIDE SYSTEM HEALTH
// ======================================

const websiteHealthRows = [
  {
    name: "Temperature",
    status: sensors.temperatureC == null ||
      !Number.isFinite(Number(sensors.temperatureC))
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  },
  {
    name: "Humidity",
    status: sensors.humidityPct == null ||
      !Number.isFinite(Number(sensors.humidityPct))
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  },
  {
    name: "Soil moisture",
    status: sensors.soilMoisturePct == null ||
      !Number.isFinite(Number(sensors.soilMoisturePct))
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  },
  {
    name: "Rain sensor",
    status: sensors.rainDetected == null
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  },
  {
    name: "MPU6050",
    status: sensors.tiltDeg == null ||
      !Number.isFinite(Number(sensors.tiltDeg))
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  },
  {
    name: "Vibration sensor",
    status: sensors.vibrationDetected == null
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  },
  {
    name: "GPS receiver",
    status: gps.valid &&
      gps.latitude != null &&
      gps.longitude != null
      ? status === "stale" ? "STALE" : "OK"
      : "NO GPS FIX"
  },
  {
    name: "Wi-Fi connection",
    status: !hasDeviceData
      ? "UNAVAILABLE"
      : status === "stale" ? "STALE" : "OK"
  }
];

// Missing or outdated components, excluding GPS without a satellite fix.
// A GPS fix may not be available indoors.

const [crossSensorDiagnostics, setCrossSensorDiagnostics] = useState([]);

const diagnosticHistory = useRef({
  lastReadingId: null,
  rainMismatch: 0,
  temperatureHumidityMismatch: 0,
  vibrationMismatch: 0,
  previousReadings: {},
  frozenCounts: {}
});

useEffect(() => {
  if (!latest || !hasDeviceData || !latest.receivedAt) {
    setCrossSensorDiagnostics([]);
    return;
  }

  const history = diagnosticHistory.current;
  const readingId = latest.receivedAt;

  if (history.lastReadingId === readingId) return;
  history.lastReadingId = readingId;

  const issues = [];

  const getNumber = value => {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };

  const temperature = getNumber(sensors.temperatureC);
  const humidity = getNumber(sensors.humidityPct);
  const soil = getNumber(sensors.soilMoisturePct);
  const tilt = getNumber(sensors.tiltDeg);

  const rain =
    sensors.rainDetected === true ||
    sensors.rainDetected === 1 ||
    sensors.rainDetected === "1" ||
    sensors.rainDetected === "true";

  const vibration =
    sensors.vibrationDetected === true ||
    sensors.vibrationDetected === 1 ||
    sensors.vibrationDetected === "1" ||
    sensors.vibrationDetected === "true";

  const addIssue = (sensor, reason, recommendation) => {
    issues.push({ sensor, reason, recommendation });
  };

  // 1. Individual reading validation
  if (temperature === null || temperature < -20 || temperature > 70)
    addIssue("Temperature sensor", "Missing or implausible temperature reading.", "Check the temperature sensor and its wiring.");

  if (humidity === null || humidity < 0 || humidity > 100)
    addIssue("Humidity sensor", "Missing or invalid humidity reading.", "Check the humidity sensor and its connection.");

  if (soil === null || soil < 0 || soil > 100)
    addIssue("Soil moisture sensor", "Missing or invalid soil moisture reading.", "Check the soil sensor and its calibration.");

  if (tilt === null || Math.abs(tilt) > 90)
    addIssue("MPU6050", "Missing or implausible tilt reading.", "Check MPU6050 communication and calibration.");

  if (sensors.rainDetected === null || sensors.rainDetected === undefined)
    addIssue("Rain sensor", "Rain reading is unavailable.", "Check rain sensor wiring and data transmission.");

  if (sensors.vibrationDetected === null || sensors.vibrationDetected === undefined)
    addIssue("Vibration sensor", "Vibration reading is unavailable.", "Check vibration sensor wiring and data transmission.");

  // 2. Temperature and humidity consistency
  // This is a broad plausibility check, not a physical law.
  const tempHumidityMismatch =
    temperature !== null &&
    humidity !== null &&
    temperature >= 40 &&
    humidity < 10;

  history.temperatureHumidityMismatch =
    tempHumidityMismatch ? history.temperatureHumidityMismatch + 1 : 0;

  if (history.temperatureHumidityMismatch >= 3)
    addIssue("Temperature / Humidity sensors", "Repeated unusual combination of high temperature and very low humidity.", "Compare both sensors with a trusted local weather reading and check calibration.");

  // 3. Rain, humidity and soil consistency
  const rainMismatch =
    rain &&
    humidity !== null &&
    soil !== null &&
    humidity <= 35 &&
    soil <= 20;

  history.rainMismatch =
    rainMismatch ? history.rainMismatch + 1 : 0;

  if (history.rainMismatch >= 3)
    addIssue("Rain sensor", "Rain is detected repeatedly while humidity and soil moisture remain low.", "Check the rain sensor for contamination, sensitivity and calibration. Also inspect the soil sensor.");

  // 4. Vibration and MPU6050 comparison
  const vibrationMismatch =
    vibration &&
    tilt !== null &&
    Math.abs(tilt) < 0.2;

  history.vibrationMismatch =
    vibrationMismatch ? history.vibrationMismatch + 1 : 0;

  if (history.vibrationMismatch >= 5)
    addIssue("Vibration sensor / MPU6050", "Vibration is repeatedly detected without a corresponding tilt change.", "Check both sensor connections and mounting. Vibration does not always produce tilt.");

  // 5. GPS validation
  if (
    gps.valid === true &&
    (
      getNumber(gps.latitude) === null ||
      getNumber(gps.longitude) === null ||
      Math.abs(Number(gps.latitude)) > 90 ||
      Math.abs(Number(gps.longitude)) > 180
    )
  ) {
    addIssue("GPS receiver", "GPS reports a valid fix but coordinates are invalid.", "Check GPS data parsing and receiver connection.");
  }

  // 6. Frozen reading detection
  const values = {
    temperature: temperature,
    humidity: humidity,
    soil: soil,
    tilt: tilt
  };

  Object.entries(values).forEach(([key, value]) => {
    if (value === null) return;

    if (history.previousReadings[key] === value) {
      history.frozenCounts[key] = (history.frozenCounts[key] || 0) + 1;
    } else {
      history.frozenCounts[key] = 0;
    }

    if (history.frozenCounts[key] >= 20) {
      const names = {
        temperature: "Temperature sensor",
        humidity: "Humidity sensor",
        soil: "Soil moisture sensor",
        tilt: "MPU6050"
      };

      addIssue(names[key], "Reading has remained unchanged for many updates.", "Check whether the sensor is responding and whether the environment is actually changing.");
    }

    history.previousReadings[key] = value;
  });

  // Remove duplicate sensor entries while retaining their diagnostic details
  const uniqueIssues = [
    ...new Map(issues.map(item => [
      item.sensor + item.reason,
      item
    ])).values()
  ];

  setCrossSensorDiagnostics(uniqueIssues);

}, [
  latest?.receivedAt,
  hasDeviceData,
  sensors.temperatureC,
  sensors.humidityPct,
  sensors.soilMoisturePct,
  sensors.rainDetected,
  sensors.tiltDeg,
  sensors.vibrationDetected,
  gps.valid,
  gps.latitude,
  gps.longitude
]);

// Existing individual sensor health checks
const sensorFaults = useMemo(() => {
  const checks = [
    ["Temperature sensor", sensors.temperatureC],
    ["Humidity sensor", sensors.humidityPct],
    ["Soil moisture sensor", sensors.soilMoisturePct],
    ["Rain sensor", sensors.rainDetected],
    ["MPU6050", sensors.tiltDeg],
    ["Vibration sensor", sensors.vibrationDetected]
  ];

  return checks
    .filter(([, value]) => value === null || value === undefined)
    .map(([name]) => ({ name, status: "unavailable" }));
}, [sensors]);

const systemHealth =
  !latest || !hasDeviceData
    ? "CHECKING"
    : status === "stale"
      ? "STALE"
      : sensorFaults.length || crossSensorDiagnostics.length
        ? "CHECK REQUIRED"
        : "NORMAL";



const popupCandidate = useMemo(() => {

  if (!latest || latest.source !== "device" || status !== "online") {
    return null;
  }

  let type = null;
  let title = "";
  let message = "";

  // Critical: existing high-risk combination
  if (risk.level === "danger") {
    type = "critical";
    title = "CRITICAL LANDSLIDE ALERT";
    message =
      "Critical sensor conditions detected. Stay away from vulnerable slopes and follow local emergency instructions.";
  }

  // Warning: elevated sensor conditions
  else if (
    sensors.soilMoisturePct >= 80 ||
    sensors.tiltDeg >= 4
  ) {
    type = "warning";
    title = "LANDSLIDE WARNING";
    message =
      "Elevated sensor readings detected. Stay alert and follow local safety guidance.";
  }

  // Watch: early indication
  else if (risk.level === "warning") {
    type = "watch";
    title = "LANDSLIDE WATCH";
    message =
      "Changing environmental conditions detected. Continue monitoring and remain alert.";
  }
else if (
  sensorFaults.length > 0 ||
  crossSensorDiagnostics.length > 0 ||
  status === "stale"
) {
  type = "checking";
  title = "SYSTEM CHECK REQUIRED";
  message = "Sensor data requires attention. Review the diagnostic results.";
}

const faultText = [
  ...sensorFaults.map(item => item.name),
  ...crossSensorDiagnostics.map(item => item.sensor)
];

const uniqueFaultText = [...new Set(faultText)].join(", ") || "None detected";
const healthText = `System health: ${systemHealth}`;
  return {
  type,
  title,
  message,
  healthText,
  faultText: uniqueFaultText,
  key: `${type}-${uniqueFaultText}`
};

}, [
  latest,
  status,
  risk,
  sensors,
  sensorFaults,
  systemHealth,
  crossSensorDiagnostics
]);

// Show a popup only when a new alert state appears.
// Acknowledging it does not stop monitoring.
useEffect(() => {

  if (!popupCandidate) {
    lastPopupKey.current = "";
    setActivePopup(null);
    return;
  }

  if (lastPopupKey.current === popupCandidate.key) {
    return;
  }

  lastPopupKey.current = popupCandidate.key;
  setActivePopup(popupCandidate);

}, [popupCandidate]);

const acknowledgePopup = () => {
  setActivePopup(null);
};
  // Use the current data source and prepare the latest 60 readings
const chartRows = history
  .filter(r => !latest?.source || r.source === latest.source);

const chartData = [...chartRows]
  .reverse()
  .slice(-60)
  .map(r => ({
    time: new Date(r.timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }),

    temperature: r.sensors?.temperatureC ?? null,

    humidity: r.sensors?.humidityPct ?? null,

    moisture: r.sensors?.soilMoisturePct ?? null,

    tilt: r.sensors?.tiltDeg ?? null,

    rain: r.sensors?.rainDetected == null
      ? null
      : Number(r.sensors.rainDetected),

    vibration: r.sensors?.vibrationDetected == null
      ? null
      : Number(r.sensors.vibrationDetected),

    source: r.source
  }));
  
const getDiagnostic = (value, name) => {
  const missing =
    value === null ||
    value === undefined ||
    (typeof value === 'number' && !Number.isFinite(value));

  if (missing) {
    return {
      status: 'unavailable',
      reading: 'No',
      detail: 'No valid reading received'
    };
  }

  if (hasDeviceData && status === 'stale') {
    return {
      status: 'stale',
      reading: 'Yes',
      detail: 'Last device reading is outdated'
    };
  }

  return {
    status: 'ok',
    reading: 'Yes',
    detail: 'Reading received; calibration not verified'
  };
};

const diagnosticRows = [
  {
    name: 'Soil moisture',
    ...getDiagnostic(sensors.soilMoisturePct, 'Soil moisture')
  },
  {
    name: 'Temperature',
    ...getDiagnostic(sensors.temperatureC, 'Temperature')
  },
  {
    name: 'Humidity',
    ...getDiagnostic(sensors.humidityPct, 'Humidity')
  },
  {
    name: 'Rain / wetness',
    ...getDiagnostic(sensors.rainDetected, 'Rain')
  },
  {
    name: 'Tilt / motion (MPU6050)',
    ...getDiagnostic(sensors.tiltDeg, 'Tilt')
  },
  {
    name: 'Vibration module',
    ...getDiagnostic(sensors.vibrationDetected, 'Vibration')
  },
  {
    name: 'GPS receiver',
    status: gps.valid && gps.latitude != null && gps.longitude != null
      ? (hasDeviceData && status === 'stale' ? 'stale' : 'ok')
      : 'unavailable',
    reading: gps.valid && gps.latitude != null && gps.longitude != null
      ? 'Yes'
      : 'No',
    detail: gps.valid && gps.latitude != null && gps.longitude != null
      ? 'Valid GPS location received'
      : 'Waiting for a valid satellite fix'
  },
  {
    name: 'Wi-Fi',
    status: !hasDeviceData
      ? 'unavailable'
      : status === 'stale'
        ? 'stale'
        : 'ok',
    reading: hasDeviceData ? 'Yes' : 'No',
    detail: !hasDeviceData
      ? 'No physical device data received'
      : status === 'stale'
        ? 'Device communication is outdated'
        : 'Device data is reaching the backend'
  }
];

  const side = <><div className="brand"><div className="brand-mark"><Leaf size={21}/></div><div><strong>TerraGuard</strong><span>FIELD INTELLIGENCE</span></div></div><div className="workspace-label">MONITORING WORKSPACE</div><nav>{nav.map(n=><button key={n.id} className={`nav-item ${page===n.id?'active':''}`} onClick={()=>{setPage(n.id);setMobileOpen(false)}}><n.icon size={18}/><span>{n.label}</span>{page===n.id&&<ChevronRight size={15} className="nav-chevron"/>}</button>)}</nav><div className="side-spacer"/><div className="node-card"><div className="node-top"><span className={`pulse ${backend==='online'?'on':''}`}/><span>MONITORING NODE</span></div><strong>{hasDeviceData ? latest.deviceId : 'No device detected'}</strong><p>{backend==='online'?'API connection available':'Backend offline'}</p><div className="node-foot"><span className={`dot ${hasDeviceData?'green':'muted'}`}/>{hasDeviceData?'Device data received':'Awaiting physical device'}</div></div><div className="sidebar-bottom"><span>IoT PROTOTYPE · V1.0</span><span>Built for field reliability</span></div></>;
  return <div className="app-shell">
    <aside className="sidebar">{side}</aside>
    {mobileOpen&&<div className="mobile-sidebar"><button className="close-menu" onClick={()=>setMobileOpen(false)}><X/></button>{side}</div>}
    <main className="main-area">
      <header className="topbar"><div className="crumb"><button className="menu-toggle" onClick={()=>setMobileOpen(true)}><Menu/></button><span>Monitoring</span><ChevronRight size={14}/><strong>{nav.find(n=>n.id===page)?.label||  (page === 'communication' ? 'Emergency Communication' : page)}</strong></div><div className="top-actions"><div className={`connection-pill ${backend}`}><span className="dot"/>{backend==='online'?'Backend connected':backend==='checking'?'Checking connection':'Backend offline'}</div><button className="icon-button" title="Refresh data" onClick={refresh}><RefreshCw size={17}/></button><div className="avatar">TG</div></div></header>
      <div className="content">
        {isSim&&<div className="sim-banner"><AlertTriangle size={18}/><div><strong>SIMULATED DATA — NOT REAL SENSOR READINGS</strong><span>These values are synthetic and are only for testing the interface.</span></div><button onClick={()=>runAction(api.clearDemo,'Demo data cleared.')} disabled={busy}>Clear demo data</button></div>}
        {error&&<div className="alert-banner error"><AlertTriangle size={18}/><span>{error} Check that the backend is running at port 4000.</span><button onClick={()=>setError('')}><X size={16}/></button></div>}
        {notice&&<div className="alert-banner success"><CheckCircle2 size={18}/><span>{notice}</span><button onClick={()=>setNotice('')}><X size={16}/></button></div>}
        {page==='overview'&&<><div className="page-heading"><div><div className="eyebrow">ENVIRONMENTAL INTELLIGENCE</div><h1>Overview</h1><p>Understand your slope conditions and the health of your monitoring node.</p></div><button className="primary-button" disabled={busy||backend!=='online'} onClick={()=>runAction(api.demo,'A labelled simulated sample was added.')}><Activity size={16}/>{busy?'Working…':'Generate demo sample'}</button></div>
          <div className="notice-strip"><CircleHelp size={17}/><span><strong>Prototype status:</strong> Risk labels use illustrative rules only. This system is not a validated landslide forecasting or public-safety warning device.</span></div>
          <div className="summary-grid">
            <section className={`risk-card ${risk.level}`}><div className="card-topline"><span>ILLUSTRATIVE RISK STATUS</span><AlertTriangle size={17}/></div><div className="risk-value">{risk.label}</div><p>{risk.desc}</p><div className="risk-bottom"><span className="status-bullet"/><span>{latest?'Based on latest available sample':'Waiting for sensor measurements'}</span></div><div className="mountain-art"><svg viewBox="0 0 360 110" preserveAspectRatio="none"><path d="M0 105 L65 40 L98 72 L165 14 L236 80 L278 48 L360 100 L360 110 L0 110Z" fill="currentColor" opacity=".10"/><path d="M0 108 L80 67 L125 89 L202 45 L260 92 L318 70 L360 98 L360 110 L0 110Z" fill="currentColor" opacity=".16"/></svg></div></section>
            <section className="stat-card"><div className="stat-header"><span>DEVICE CONNECTION</span><div className="stat-icon"><RadioTower size={18}/></div></div><strong className="stat-main">{hasDeviceData?(status==='stale'?'Stale data':'Connected'):'Awaiting device data'}</strong><p>{hasDeviceData?`Node ${latest.deviceId}`:'No physical-device measurements received yet'}</p><div className="stat-divider"/><div className="stat-foot"><span className={`dot ${hasDeviceData&&status!=='stale'?'green':'muted'}`}/>{hasDeviceData?`Last update ${date(latest.timestamp)}`:'Ready for first reading'}</div></section>
            <section className="stat-card"><div className="stat-header"><span>SYSTEM HEALTH</span><div className="stat-icon"><ShieldCheck size={18}/></div></div><strong className="stat-main">{backend==='online'?'API available':'API offline'}</strong><p>Backend service status, not proof that all sensors work.</p><div className="stat-divider"/><div className="stat-foot"><span className={`dot ${backend==='online'?'green':'red'}`}/>{backend==='online'?'API responds successfully':'Cannot reach API'}</div></section>
          </div><button
  type="button"
  className="communication-shortcut"
  onClick={() => setPage('communication')}
>
  <div className="communication-shortcut-icon">
    <RadioTower size={25} />
  </div>

  <div className="communication-shortcut-content">
    <div className="communication-shortcut-heading">
      <h3>Emergency Communication</h3>
      <span className="communication-shortcut-tag">
        ALERT NETWORK
      </span>
    </div>

    <p>
      Manage nearby geofence notifications and emergency broadcast alerts.
    </p>

    <div className="communication-shortcut-features">
      <span>
        <MapPin size={14} />
        GPS Geofence Alerts
      </span>

      <span>
        <RadioTower size={14} />
        Emergency Broadcast
      </span>
    </div>
  </div>

  <div className="communication-shortcut-arrow">
    <ArrowRight size={21} />
  </div>
</button>
          
          <div className="section-title"><div><h2>Environmental readings</h2><p>Latest measurements from the selected monitoring node</p></div><button className="text-button" onClick={()=>setPage('sensors')}>View sensor data <ChevronRight size={15}/></button></div>
          <div className="metric-grid">{metrics.map(m=><div className="metric-card" key={m.label}><div className="metric-icon"><m.icon size={18}/></div><div className="metric-label">{m.label}</div><div className="metric-value">{m.value}</div><div className="metric-desc">{m.desc}</div></div>)}</div>
          {/* Continuous sensor graphs */}
<div className="live-chart-grid">
  {overviewCharts.map(chart => (
    <SensorTrendChart
      key={chart.key}
      chart={chart}
      data={chartData}
    />
  ))}
</div>

{/* Recent activity */}
<section className="panel events-panel">
  <div className="panel-heading">
    <div>
      <h2>Recent activity</h2>
      <p>Latest system events</p>
    </div>

    <button
      className="text-button"
      onClick={() => setPage('events')}
    >
      View all <ChevronRight size={15}/>
    </button>
  </div>

  <div className="event-list">
    {events.slice(0, 5).map(ev => (
      <div className="event-row" key={ev.id}>
        <div className={`event-symbol ${
          ev.source === 'simulated' ? 'amber' : ''
        }`}>
          <Activity size={15}/>
        </div>

        <div className="event-copy">
          <strong>{ev.type.replaceAll('_', ' ')}</strong>
          <span>{ev.description}</span>
          <small>{date(ev.timestamp)} · {ev.source}</small>
        </div>
      </div>
    ))}

    {!events.length && (
      <div className="empty-inline">
        No events recorded yet.
      </div>
    )}
  </div>
</section>
        </>}
        {page==='sensors'&&<><div className="page-heading"><div><div className="eyebrow">MEASUREMENTS</div><h1>Sensor data</h1><p>Current readings, units and data provenance.</p></div><button className="secondary-button" onClick={refresh}><RefreshCw size={16}/>Refresh</button></div><div className="metric-grid">{metrics.map(m=><div className="metric-card" key={m.label}><div className="metric-icon"><m.icon size={18}/></div><div className="metric-label">{m.label}</div><div className="metric-value">{m.value}</div><div className="metric-desc">{m.desc}</div></div>)}</div><section className="panel table-panel"><div className="panel-heading"><div><h2>Latest measurement record</h2><p>Timestamp: {date(latest?.timestamp)}</p></div><span className={`source-chip ${isSim?'sim':'device'}`}>{latest?(isSim?'SIMULATED':'DEVICE DATA'):'NO DATA'}</span></div>{latest?<div className="data-table-wrap"><table><thead><tr><th>Sensor</th><th>Reading</th><th>Health flag</th><th>Source</th></tr></thead><tbody>{metrics.map(m=>{const val=m.key==='gps'?(gps.valid?`${Number(gps.latitude).toFixed(5)}, ${Number(gps.longitude).toFixed(5)}`:null):sensors[m.key];return <tr key={m.label}><td>{m.label}</td><td>{val===null||val===undefined?'Unavailable':typeof val==='boolean'?(val?'Detected':'Not detected'):String(val)+(m.key==='temperatureC'?' °C':['humidityPct','soilMoisturePct'].includes(m.key)?'%':m.key==='tiltDeg'?'°':'')}</td><td><span className={`health-chip ${healthFlags[m.health]==='ok'?'ok':healthFlags[m.health]==='fault'?'fault':'unknown'}`}>{healthFlags[m.health]||'unknown'}</span></td><td>{latest.source}</td></tr>})}</tbody></table></div>:<div className="empty-state"><Database/><strong>Awaiting data</strong><span>No real or simulated measurements are available.</span><button className="primary-button" onClick={()=>runAction(api.demo,'Demo sample added.')}>Generate demo sample</button></div>}</section><section className="panel chart-panel"><div className="panel-heading"><div><h2>Reading history</h2><p>In-memory recent history</p></div></div>{chartData.length?<div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><CartesianGrid stroke="	#dce9df" strokeDasharray="3 4"/><XAxis dataKey="time" tick={{fill:'#52715a',fontSize:11}}/><YAxis tick={{fill:'#52715a',fontSize:11}}/><Tooltip contentStyle={{background:'#ffffff',border:'1px solid #d5e8d9',borderRadius:10,color:'#174b2a',boxShadow:'0 8px 24px rgba(38,91,51,0.12)'}}/><Area type="monotone" dataKey="moisture" name="Moisture %" stroke="#75c995" fill="#75c995" fillOpacity={.12}/></AreaChart></ResponsiveContainer></div>:<div className="empty-inline">No history available yet.</div>}</section></>}
       {page === 'communication' && (
  <div className="communication-page">
    <div className="communication-page-heading">
      <div>
        <h1>Emergency Communication</h1>
        <p>
          Manage GPS-based danger-zone alerts and emergency broadcast services.
        </p>
      </div>
      <span className="communication-page-label">
        TERRAGUARD ALERT NETWORK
      </span>
    </div>

    <div className="communication-page-grid">
      <GeofenceAlert
        risk={risk}
        latest={latest}
      />

      <CommunicationPanel />
    </div>
  </div>
)}
        {page==='diagnostics'&&<><div className="page-heading"><div><div className="eyebrow">TRUST THE DATA</div><h1>System diagnostics</h1><p>Sensor availability and data quality checks. Unknown means not confirmed.</p></div><button className="secondary-button" onClick={refresh}><RefreshCw size={16}/>Refresh checks</button></div><div className="notice-strip"><ShieldCheck size={17}/><span>Software diagnostics cannot detect every physical fault. A stable reading can be legitimate; repeated values should be treated as a possible issue, not proof of failure.</span></div>
<section className="panel table-panel">
  <div className="panel-heading">
    <div>
      <h2>Cross-Sensor Diagnosis</h2>
      <p>Comparisons between related sensor readings</p>
    </div>
    <span className={`health-chip ${
      crossSensorDiagnostics.length > 0 ? "unknown" : "ok"
    }`}>
      {crossSensorDiagnostics.length > 0
        ? "CHECK REQUIRED"
        : "NO ISSUES DETECTED"}
    </span>
  </div>

  {crossSensorDiagnostics.length === 0 ? (
    <div className="empty-inline">
      No cross-sensor inconsistencies detected.
      Continue monitoring incoming readings.
    </div>
  ) : (
    <div className="diagnostic-results">
      {crossSensorDiagnostics.map((item, index) => (
        <div className="diagnostic-item" key={index}>
          <strong>{item.sensor}</strong>
          <p>{item.reason}</p>
          <small>
            Recommendation: {item.recommendation}
          </small>
        </div>
      ))}
    </div>
  )}
</section>
<div className="summary-grid"><section className="stat-card"><div className="stat-header"><span>BACKEND STATUS</span><Database size={18}/></div><strong className="stat-main">{backend==='online'?'Online':'Offline'}</strong><p>API health endpoint</p></section><section className="stat-card"><div className="stat-header"><span>DEVICE STATUS</span><Cpu size={18}/></div><strong className="stat-main">{hasDeviceData?(status==='stale'?'Stale':'Data received'):'Awaiting data'}</strong><p>{hasDeviceData?latest.deviceId:'No physical device identifier received'}</p></section><section className="stat-card"><div className="stat-header"><span>LAST CHECK</span><Clock3 size={18}/></div><strong className="stat-main compact">{date(lastCheck)}</strong><p>Dashboard refreshes every 5 seconds</p></section></div><section className="panel table-panel"><div className="panel-heading"><div><h2>Sensor health matrix</h2><p>Based on the most recent received record</p></div></div>
<div className="data-table-wrap">
  <table>
    <thead>
      <tr>
        <th>Component</th>
        <th>Reading available</th>
        <th>Website assessment</th>
        <th>Interpretation</th>
      </tr>
    </thead>

    <tbody>
      {diagnosticRows.map((item) => (
        <tr key={item.name}>
          <td>{item.name}</td>

          <td>{item.reading}</td>

          <td>
            <span className={`health-chip ${
              item.status === 'ok'
                ? 'ok'
                : item.status === 'stale'
                  ? 'unknown'
                  : 'unknown'
            }`}>
              {item.status === 'ok'
                ? 'OK'
                : item.status === 'stale'
                  ? 'Stale'
                  : 'Unavailable'}
            </span>
          </td>

          <td>{item.detail}</td>
        </tr>
      ))}
    </tbody>
  </table>
</div>
<div className="panel-note">Stale-data threshold: {60} seconds by default. The backend exposes the configured threshold via the latest-reading API.</div></section></>}
        {page==='events'&&<><div className="page-heading"><div><div className="eyebrow">AUDIT TRAIL</div><h1>Event history</h1><p>Timestamped updates, diagnostics and demo activity.</p></div><button className="secondary-button" onClick={refresh}><RefreshCw size={16}/>Refresh</button></div><section className="panel table-panel"><div className="panel-heading"><div><h2>All recent events</h2><p>Stored in memory; cleared when backend restarts</p></div><span className="count-chip">{events.length} events</span></div>{events.length?<div className="data-table-wrap"><table><thead><tr><th>Time</th><th>Type</th><th>Description</th><th>Source</th></tr></thead><tbody>{events.map(ev=><tr key={ev.id}><td>{date(ev.timestamp)}</td><td>{ev.type.replaceAll('_',' ')}</td><td>{ev.description}</td><td><span className={`source-chip ${ev.source==='simulated'?'sim':'device'}`}>{ev.source}</span></td></tr>)}</tbody></table></div>:<div className="empty-state"><Clock3/><strong>No events yet</strong><span>Events will appear when data arrives.</span></div>}</section></>}
        {page==='settings'&&<><div className="page-heading"><div><div className="eyebrow">CONFIGURATION</div><h1>Settings</h1><p>Connection information and prototype configuration.</p></div></div><section className="panel settings-panel"><div className="settings-row"><div className="settings-icon"><Wifi size={19}/></div><div className="settings-copy"><strong>Backend API</strong><span>Vite proxies /api requests to http://localhost:4000.</span></div><span className={`health-chip ${backend==='online'?'ok':'fault'}`}>{backend}</span></div><div className="settings-row"><div className="settings-icon"><Cpu size={19}/></div><div className="settings-copy"><strong>Device ID</strong><span>{hasDeviceData?latest.deviceId:'Not detected — connect ESP32 and send a reading.'}</span></div></div><div className="settings-row"><div className="settings-icon"><Clock3 size={19}/></div><div className="settings-copy"><strong>Stale data threshold</strong><span>Default 60 seconds; configure with backend/.env → STALE_AFTER_SECONDS.</span></div></div><div className="settings-row"><div className="settings-icon"><Database size={19}/></div><div className="settings-copy"><strong>Storage mode</strong><span>In-memory only. History is reset when the backend restarts.</span></div></div><div className="settings-row"><div className="settings-icon"><RadioTower size={19}/></div><div className="settings-copy"><strong>ESP32 data endpoint</strong><span>POST http://YOUR_COMPUTER_IP:4000/api/sensors · ESP32 and computer must use the same Wi-Fi network.</span></div></div><div className="settings-row"><div className="settings-icon"><Activity size={19}/></div><div className="settings-copy"><strong>Supported modules</strong><span>DHT22, capacitive soil moisture, rain/wetness, vibration, MPU6050 and UART GPS. GPS appears after a valid satellite fix.</span></div></div><div className="settings-actions"><button className="secondary-button" onClick={()=>runAction(api.health,'Backend connection test succeeded.')}><Wifi size={16}/>Test connection</button><button className="secondary-button" onClick={refresh}><RefreshCw size={16}/>Refresh status</button></div></section><section className="panel"><div className="panel-heading"><div><h2>Illustrative rule thresholds</h2><p>Change these only after understanding the limitations.</p></div></div><div className="threshold-list"><div><span>Soil moisture warning</span><strong>≥ 65%</strong></div><div><span>Soil moisture high (combined)</span><strong>≥ 80%</strong></div><div><span>Tilt warning / high</span><strong>≥ 2° / ≥ 4°</strong></div><div><span>Rain detection</span><strong>Wetness detected</strong></div></div><div className="panel-note">These are software demonstration values, not field-validated geological thresholds. Calibrate sensors and seek qualified geological guidance before any real-world interpretation.</div></section></>}
        <footer className="footer"><span>© TerraGuard · Educational IoT prototype</span><span><span className="dot green"/> {backend==='online'?'API reachable':'API unavailable'} · {lastCheck?`Checked ${new Date(lastCheck).toLocaleTimeString()}`:'Not checked'}</span></footer>
      </div>
    </main>
     {/* GLOBAL TERRAGUARD ALERT POPUP */}
    {activePopup && (
      <div className="tg-popup-overlay">
        <section
          className={`tg-popup tg-${activePopup.type}`}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="tg-popup-title"
        >
          <div className="tg-popup-heading">
            <div className="tg-popup-icon">
              <AlertTriangle size={25} />
            </div>

            <div>
              <span className="tg-popup-label">
                TERRAGUARD MONITORING SYSTEM
              </span>

              <h2 id="tg-popup-title">
                {activePopup.title}
              </h2>
            </div>
          </div>

          <p className="tg-popup-message">
            {activePopup.message}
          </p>

          <div className="tg-popup-details">
            <div>
              <span>SYSTEM HEALTH</span>
              <strong>{activePopup.healthText}</strong>
            </div>

            <div>
              <span>SENSOR DIAGNOSTICS</span>
              <strong>
                {activePopup.faultText === "None reported"
                  ? "No sensor faults reported"
                  : activePopup.faultText}
              </strong>
            </div>

            <div>
              <span>DEVICE</span>
              <strong>{latest?.deviceId || "Unknown"}</strong>
            </div>

            <div>
              <span>LAST READING</span>
              <strong>{date(latest?.receivedAt)}</strong>
            </div>
          </div>

          <button
            className="tg-popup-acknowledge"
            onClick={acknowledgePopup}
          >
            <CheckCircle2 size={18} />
            Acknowledge alert
          </button>

          <p className="tg-popup-footer">
            Monitoring continues after acknowledgement.
          </p>
        </section>
      </div>
    )}

  </div>;
}
function App() {
  if (window.location.pathname === "/resident-register") {
    return <ResidentRegister />;
  }

  return <DashboardApp />;
}

export default App;
