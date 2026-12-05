import { runWaterComparison, runThicknessSweep, simulateWaterSecurity } from "./water-security.js";

const $ = (id) => document.getElementById(id);
const defaults = {
  thickness: 2, incidence: 0, spread: 0, absorption: 0.05, scattering: 0.1,
  leak: 2, end: 1, offset: 4, aperture: 10, noise: 0.06, bits: 12000
};
const thicknesses = [0.2, 0.5, 1, 2, 5, 10, 15, 20];
const worker = new Worker(new URL("./water-security-worker.js", import.meta.url), { type: "module" });
let requestId = 0;
let busy = false;

function config() {
  return {
    thicknessMm: Number($("thickness").value),
    absorptionM1: Number($("absorption").value),
    scatteringM1: Number($("scattering").value),
    incidentAngleDeg: Number($("incidence").value),
    incidentAngleSpreadDeg: Number($("spread").value),
    sideLeakageFraction: Number($("leak").value) / 100,
    endAccessFraction: Number($("end").value) / 100,
    eveOffsetM: Number($("offset").value) / 100,
    eveApertureMm: Number($("aperture").value),
    noiseStd: Number($("noise").value),
    bits: Number($("bits").value),
    photonPackets: 5000,
    seed: 20261205
  };
}

function sync() {
  const formats = {
    thickness: v => v.toFixed(1) + " mm",
    absorption: v => v.toFixed(2) + " m⁻¹",
    scattering: v => v.toFixed(1) + " m⁻¹",
    incidence: v => v.toFixed(0) + "°",
    spread: v => v.toFixed(0) + "°",
    leak: v => v.toFixed(1) + "%",
    end: v => v.toFixed(1) + "%",
    offset: v => v.toFixed(1) + " cm",
    aperture: v => v.toFixed(0) + " mm",
    noise: v => v.toFixed(2)
  };
  for (const [id, format] of Object.entries(formats)) {
    const output = $(id + "-out");
    if (output) output.textContent = format(Number($(id).value));
  }
}

function pct(value) {
  return (value * 100).toFixed(3) + "%";
}

function setStatus(message, isError = false) {
  const status = $("run-status");
  if (status) {
    status.textContent = message;
    status.style.color = isError ? "#ff8d8d" : "#91a4bc";
  }
}

function setBusy(value, message = "") {
  busy = value;
  for (const id of ["run", "compare", "sweep"]) $(id).disabled = value;
  if (message) setStatus(message);
}

function renderRows(results, isSweep = false) {
  $("comparison").innerHTML = results.map(result => {
    const label = isSweep
      ? result.thicknessMm.toFixed(1) + " mm jacket"
      : ({ baseline: "Free-space", jacket: "Air core + water jacket", watercore: "Water core + air cladding" }[result.design] || result.design);
    return "<tr><td>" + label + "</td><td>" + pct(result.bobPowerFraction) +
      "</td><td>" + pct(result.evePowerFraction) + "</td><td>" + pct(result.bobBer) +
      "</td><td>" + pct(result.eveBer) + "</td></tr>";
  }).join("");
}

function renderMetrics(result) {
  $("bob-power").textContent = pct(result.bobPowerFraction);
  $("eve-power").textContent = pct(result.evePowerFraction);
  $("bob-ber").textContent = pct(result.bobBer);
  $("eve-ber").textContent = pct(result.eveBer);
}

function drawChart(results) {
  const canvas = $("chart");
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  if (!results || results.length === 0) {
    ctx.fillStyle = "#91a4bc";
    ctx.fillText("Run the thickness study to populate this chart.", 24, 32);
    return;
  }

  const max = Math.max(...results.map(result => result.evePowerFraction), 0.0001);
  const left = 76, right = width - 24, top = 18, bottom = height - 42;
  ctx.font = "12px monospace";
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#26374d";
  ctx.fillStyle = "#91a4bc";

  for (let tick = 0; tick <= 4; tick++) {
    const y = top + (bottom - top) * tick / 4;
    const value = max * (1 - tick / 4);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.fillText((value * 100).toFixed(3) + "%", 5, y + 4);
  }

  ctx.strokeStyle = "#68e4ed";
  ctx.fillStyle = "#68e4ed";
  ctx.lineWidth = 2;
  ctx.beginPath();
  results.forEach((result, index) => {
    const x = left + (right - left) * index / Math.max(1, results.length - 1);
    const y = bottom - (result.evePowerFraction / max) * (bottom - top);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = "#91a4bc";
    ctx.fillText(result.thicknessMm.toFixed(1), x - 9, height - 20);
    ctx.fillStyle = "#68e4ed";
  });
  ctx.stroke();
  ctx.fillStyle = "#91a4bc";
  ctx.fillText("Water jacket thickness (mm)", left, height - 5);
}

function renderRun(result) {
  renderMetrics(result);
  renderRows([result]);
  $("interpretation").textContent =
    "Bob decodes with " + pct(result.bobBer) + " bit error; Eve decodes with " + pct(result.eveBer) +
    ". Calculated ballistic transmission through the water is " + pct(result.water.ballistic) +
    ". The air-core jacket does not attenuate the axial beam in this model; only the configured side-leakage path crosses the water. Exposed-end access bypasses the jacket.";
  $("assumptions").textContent =
    "Beer–Lambert ballistic transmission: " + result.water.ballistic.toFixed(6) +
    ". Monte Carlo outer transmission: " + pct(result.transport.outerTransmittedFraction) +
    " ± " + (1.96 * result.transport.outerTransmissionStandardError * 100).toFixed(3) +
    " percentage points (approx. 95% interval). Eve angular capture: " +
    pct(result.transport.eveCapturedFraction) + " ± " +
    (1.96 * result.transport.captureStandardError * 100).toFixed(3) +
    " percentage points. Entry reflection: " + pct(result.transport.entryReflectedFraction) +
    ". Return through inner boundary: " + pct(result.transport.returnedToCoreFraction) +
    ". Absorbed: " + pct(result.transport.absorbedFraction) +
    ". Safety-cap truncation: " + pct(result.transport.truncatedFraction) +
    ". Mean scattering events: " + result.transport.meanScatterEvents.toFixed(3) +
    ". Planar slab approximation, not a cylindrical wave solver.";
}

function request(action, settings = {}) {
  if (busy) return;
  setBusy(true, settings.status || "Running simulation…");
  const id = ++requestId;
  worker.postMessage({ id, action, config: config(), ...settings });
}

worker.addEventListener("message", event => {
  const { id, action, result, error } = event.data;
  if (id !== requestId) return;
  setBusy(false);
  if (error) {
    setStatus("Simulation failed: " + error, true);
    $("interpretation").textContent = "Simulation error: " + error;
    return;
  }

  if (action === "run") {
    renderRun(result);
    setStatus("Experiment completed.");
  } else if (action === "compare") {
    renderRows(result);
    renderMetrics(result[1]);
    $("interpretation").textContent =
      "Geometry comparison completed. Metrics show the air-core + water-jacket design; the table compares all three geometries. These are simulated estimates, not measurements.";
    setStatus("Design comparison completed.");
  } else if (action === "sweep") {
    drawChart(result);
    renderRows(result, true);
    $("interpretation").textContent =
      "Thickness parameter study completed. The chart and table show Eve's received-power estimate at each jacket thickness. With clear-water coefficients, millimetre-scale thickness may produce only a very small attenuation effect.";
    setStatus("Thickness parameter study completed.");
  } else if (action === "initial") {
    drawChart(result.sweep);
    renderRun(result.current);
    setStatus("Ready. Adjust parameters and run an experiment.");
  }
});

worker.addEventListener("error", event => {
  setBusy(false);
  setStatus("The simulation worker failed to load: " + event.message, true);
  $("interpretation").textContent = "The simulation could not start. Reload the page; if the issue persists, check the browser console.";
});

for (const id of Object.keys(defaults)) {
  $(id).addEventListener("input", sync);
  $(id).addEventListener("change", sync);
}
for (const [id, value] of Object.entries(defaults)) $(id).value = value;
sync();

$("run").addEventListener("click", () => request("run", { status: "Running current experiment…" }));
$("compare").addEventListener("click", () => request("compare", { status: "Comparing optical designs…" }));
$("sweep").addEventListener("click", () => request("sweep", { thicknesses, status: "Calculating thickness parameter study…" }));

request("initial", { thicknesses, status: "Preparing experiment and parameter study…" });
