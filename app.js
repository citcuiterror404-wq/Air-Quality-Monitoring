const DB_URL = "https://air-quality-monitoring-2be69-default-rtdb.firebaseio.com";

const FIELDS = [
  ["pm1", "PM1.0", "ug/m3"],
  ["pm25", "PM2.5", "ug/m3"],
  ["pm10", "PM10", "ug/m3"],
  ["temp", "Temperature", "C"],
  ["hum", "Humidity", "%"],
  ["mq2", "MQ-2 (Smoke/Gas)", "raw"],
  ["mq3", "MQ-3 (Alcohol)", "raw"],
  ["mq4", "MQ-4 (Methane)", "raw"],
  ["mq6_alert", "MQ-6 Alert (DOUT)", "0/1"],
  ["mq7", "MQ-7 (CO)", "raw"],
  ["mq9", "MQ-9 (CO/Gas)", "raw"],
  ["mq135", "MQ-135 (VOC/AQI)", "raw"]
];

let latestData = null;

function computeStatus(d) {
  if (Number(d.mq6_alert) === 1 || Number(d.pm25) >= 150 || Number(d.mq135) >= 2600) {
    return { label: "Danger", color: "#ef4444" };
  }
  if (Number(d.pm25) >= 75 || Number(d.mq135) >= 1800) {
    return { label: "Unhealthy", color: "#f97316" };
  }
  if (Number(d.pm25) >= 35 || Number(d.mq135) >= 1100) {
    return { label: "Average", color: "#eab308" };
  }
  return { label: "Good", color: "#22c55e" };
}

function renderCards(data) {
  const cards = document.getElementById("cards");
  if (!cards) return;
  cards.innerHTML = FIELDS.map(([key, label, unit]) => {
    const val = data && data[key] !== undefined ? data[key] : "--";
    return `<div class="card"><div class="label">${label}</div><div class="val">${val} <span style="font-size:13px;color:#94a3b8;">${unit}</span></div></div>`;
  }).join("");
}

function renderDashboard(data, statusBox, statusText, lastSeen) {
  if (!data) {
    statusText.textContent = "No Data";
    lastSeen.textContent = "Firebase /Live is currently null";
    renderCards(null);
    return;
  }

  const st = computeStatus(data);
  statusBox.style.borderLeftColor = st.color;
  statusText.textContent = st.label;
  statusText.style.color = st.color;

  const t = data.ts ? new Date(data.ts * 1000).toLocaleTimeString() : new Date().toLocaleTimeString();
  const alertPart = data.alerts ? ` | Alerts: ${data.alerts}` : "";
  lastSeen.textContent = `Last update: ${t}${alertPart}`;
  renderCards(data);
}

function startLiveStream() {
  const statusBox = document.getElementById("statusBox");
  const statusText = document.getElementById("statusText");
  const lastSeen = document.getElementById("lastSeen");
  if (!statusBox) return;

  renderCards(null);

  const es = new EventSource(`${DB_URL}/Live.json`);

  es.addEventListener("put", (event) => {
    const payload = JSON.parse(event.data);
    if (!payload) return;
    if (payload.path === "/") {
      latestData = payload.data || null;
    } else if (latestData && payload.path) {
      const key = payload.path.replace(/^\/+/, "");
      if (key) latestData[key] = payload.data;
    }
    renderDashboard(latestData, statusBox, statusText, lastSeen);
  });

  es.addEventListener("patch", (event) => {
    const payload = JSON.parse(event.data);
    if (!payload || !payload.data) return;
    latestData = Object.assign({}, latestData || {}, payload.data);
    renderDashboard(latestData, statusBox, statusText, lastSeen);
  });

  es.onerror = () => {
    lastSeen.textContent = "Stream reconnecting... (check Firebase Rules if blocked)";
  };
}

startLiveStream();
