import { runWaterComparison, runThicknessSweep, simulateWaterSecurity } from "./water-security.js";

const $ = id => document.getElementById(id);
const defaults = {
  thickness: 2, incidence: 0, spread: 0, absorption: 0.05, scattering: 10,
  leak: 10, end: 0.1, offset: 1, aperture: 10, noise: 0.06, bits: 12000
};
const thicknesses = [0.2, 0.5, 1, 2, 5, 10, 15, 20];
const requiredIds = [
  "thickness", "incidence", "spread", "absorption", "scattering", "leak", "end",
  "offset", "aperture", "noise", "bits", "photon-packets", "seed", "run", "compare", "sweep", "export",
  "run-status", "bob-power", "eve-power", "bob-ber", "eve-ber", "interpretation",
  "comparison", "chart", "assumptions"
];
const missing = requiredIds.filter(id => !$(id));
if (missing.length) {
  const status = $("run-status");
  if (status) status.textContent = "Page setup error. Missing elements: " + missing.join(", ");
  throw new Error("AirShield UI is missing required elements: " + missing.join(", "));
}

let worker = null;
let requestId = 0;
let busy = false;
let activeRequest = null;
let lastExport = null;

function readConfig() {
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
    photonPackets: Number($("photon-packets").value),
    seed: Number($("seed").value)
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
    $(id + "-out").textContent = format(Number($(id).value));
  }
}

function pct(value, digits = 4) {
  return (100 * value).toFixed(digits) + "%";
}

function setStatus(message, isError = false) {
  const status = $("run-status");
  status.textContent = message;
  status.dataset.state = isError ? "error" : "normal";
}

function setBusy(value, message) {
  busy = value;
  for (const id of ["run", "compare", "sweep"]) $(id).disabled = value;
  $("export").disabled = value || !lastExport;
  if (message) setStatus(message);
}

function ciLabel(result) {
  const ci = result.evePowerCi95 || {
    lower: Math.max(0, result.evePowerFraction - 1.96 * (result.evePowerStandardError || 0)),
    upper: Math.min(1, result.evePowerFraction + 1.96 * (result.evePowerStandardError || 0))
  };
  const halfWidth = (ci.upper - ci.lower) / 2;
  return "± " + (halfWidth * 100).toFixed(5) + " pp";
}

function renderRows(results, isSweep = false) {
  $("comparison").innerHTML = results.map(result => {
    const label = isSweep
      ? result.thicknessMm.toFixed(1) + " mm jacket"
      : ({ baseline: "Free-space", jacket: "Air core + water jacket", watercore: "Water core + air cladding" }[result.design] || result.design);
    return "<tr><td>" + label + "</td><td>" + pct(result.bobPowerFraction) +
      "</td><td>" + pct(result.evePowerFraction) + "</td><td>" + ciLabel(result) +
      "</td><td>" + pct(result.bobBer) + "</td><td>" + pct(result.eveBer) + "</td></tr>";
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
  ctx.font = "12px monospace";
  ctx.lineWidth = 1;

  if (!results || results.length < 2) {
    ctx.fillStyle = "#91a4bc";
    ctx.fillText("Run the thickness study to populate this chart.", 24, 32);
    return;
  }

  const sorted = [...results].sort((a, b) => a.thicknessMm - b.thicknessMm);
  const xMin = Math.min(...sorted.map(r => r.thicknessMm));
  const xMax = Math.max(...sorted.map(r => r.thicknessMm));
  const estimates = sorted.flatMap(r => {
    const ci = r.evePowerCi95 || { lower: r.evePowerFraction, upper: r.evePowerFraction };
    return [ci.lower, ci.upper];
  });
  let yMin = Math.max(0, Math.min(...estimates));
  let yMax = Math.max(...estimates);
  const scale = Math.max(yMax - yMin, Math.max(yMax * 0.02, 0.000001));
  yMin = Math.max(0, yMin - scale * 0.15);
  yMax += scale * 0.15;
  if (yMax <= yMin) yMax = yMin + 0.000001;

  const left = 92, right = width - 22, top = 18, bottom = height - 48;
  const x = value => left + (value - xMin) / Math.max(1e-9, xMax - xMin) * (right - left);
  const y = value => bottom - (value - yMin) / (yMax - yMin) * (bottom - top);

  ctx.strokeStyle = "#26374d";
  ctx.fillStyle = "#91a4bc";
  for (let tick = 0; tick <= 4; tick++) {
    const value = yMin + (yMax - yMin) * tick / 4;
    const py = y(value);
    ctx.beginPath();
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.stroke();
    ctx.fillText(pct(value, 5), 4, py + 4);
  }

  const xTicks = [0, 5, 10, 15, 20].filter(value => value >= xMin && value <= xMax);
  for (const value of xTicks) {
    const px = x(value);
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
    ctx.fillText(String(value), px - 8, height - 28);
  }

  ctx.strokeStyle = "#68e4ed";
  ctx.fillStyle = "#68e4ed";
  ctx.lineWidth = 2;
  ctx.beginPath();
  sorted.forEach((result, index) => {
    const px = x(result.thicknessMm);
    const py = y(result.evePowerFraction);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  for (const result of sorted) {
    const px = x(result.thicknessMm);
    const py = y(result.evePowerFraction);
    const ci = result.evePowerCi95 || { lower: result.evePowerFraction, upper: result.evePowerFraction };
    ctx.strokeStyle = "#e4bd7a";
    ctx.beginPath();
    ctx.moveTo(px, y(ci.lower));
    ctx.lineTo(px, y(ci.upper));
    ctx.moveTo(px - 4, y(ci.lower));
    ctx.lineTo(px + 4, y(ci.lower));
    ctx.moveTo(px - 4, y(ci.upper));
    ctx.lineTo(px + 4, y(ci.upper));
    ctx.stroke();
    ctx.fillStyle = "#68e4ed";
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#91a4bc";
  ctx.fillText("Water jacket thickness (mm)", left, height - 5);
}

function renderRun(result) {
  renderMetrics(result);
  renderRows([result]);
  $("interpretation").textContent =
    "Bob receives " + pct(result.bobPowerFraction) + " of launched power; Eve receives an estimated " +
    pct(result.evePowerFraction) + ". Bob's BER proxy is " + pct(result.bobBer) +
    " and Eve's is " + pct(result.eveBer) +
    ". In this air-core geometry, the jacket does not attenuate the axial beam: only the configured side-leakage path crosses water. End-access leakage bypasses the jacket.";
  $("assumptions").textContent =
    "Beer–Lambert ballistic reference: " + result.water.ballistic.toFixed(6) +
    ". Slab outer transmission: " + pct(result.transport.outerTransmittedFraction) +
    " ± " + (1.96 * result.transport.outerTransmissionStandardError * 100).toFixed(4) +
    " percentage points (approx. 95% interval). Eve angular capture: " +
    pct(result.transport.eveCapturedFraction) + " ± " +
    (1.96 * result.transport.captureStandardError * 100).toFixed(4) +
    " percentage points. Entry reflection: " + pct(result.transport.entryReflectedFraction) +
    "; inner-boundary return: " + pct(result.transport.returnedToCoreFraction) +
    "; absorption: " + pct(result.transport.absorbedFraction) +
    "; safety-cap truncation: " + pct(result.transport.truncatedFraction) +
    ". Planar slab Monte Carlo, not a cylindrical full-wave optical model.";
}

function renderSweepAssumptions(results) {
  if (!results || results.length === 0) {
    $("assumptions").textContent = "No thickness-study results are available yet.";
    return;
  }
  const sorted = [...results].sort((a, b) => a.thicknessMm - b.thicknessMm);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const delta = last.evePowerFraction - first.evePowerFraction;
  const relative = first.evePowerFraction > 0 ? (delta / first.evePowerFraction) * 100 : null;
  const side = last.eveSideLeakagePowerFraction ?? 0;
  const bypass = last.eveEndBypassPowerFraction ?? 0;
  const packets = last.transport?.photonPackets ?? "unknown";
  $("assumptions").textContent =
    "Thickness study: " + first.thicknessMm.toFixed(1) + "–" + last.thicknessMm.toFixed(1) +
    " mm; " + packets + " photon packets per point. Eve power changed by " +
    (delta * 100).toFixed(5) + " percentage points (" +
    (relative === null ? "relative change unavailable" : relative.toFixed(2) + "%") +
    ") across the sweep. At the thickest point, estimated side-leakage contribution is " +
    (side * 100).toFixed(5) + "% and exposed-end bypass is " + (bypass * 100).toFixed(5) +
    "%. End bypass does not pass through the water. Monte Carlo interval reflects sampling only; " +
    "the planar-slab geometry and assumed leakage fractions remain model limitations.";
}

function saveExport(action, config, results) {
  lastExport = { action, config: { ...config }, results: [...results], createdAt: new Date().toISOString() };
  $("export").disabled = false;
}

function exportCsv() {
  if (!lastExport) {
    setStatus("Run an experiment or study before exporting.", true);
    return;
  }
  const headers = [
    "recorded_at_utc", "analysis", "seed", "thickness_mm", "absorption_m1",
    "scattering_m1", "incident_angle_deg", "incident_angle_spread_deg",
    "side_leakage_fraction", "end_access_fraction", "eve_offset_m",
    "eve_aperture_mm", "noise_std", "bits", "photon_packets", "design",
    "bob_power_fraction", "eve_power_fraction", "eve_power_ci95_lower",
    "eve_power_ci95_upper", "eve_side_leakage_power_fraction", "eve_end_bypass_power_fraction",
    "bob_ber", "eve_ber", "slab_outer_transmission",
    "eve_angular_capture", "entry_reflected_fraction", "returned_inner_fraction",
    "absorbed_fraction", "truncated_fraction"
  ];
  const rows = lastExport.results.map(result => {
    const c = lastExport.config;
    const ci = result.evePowerCi95 || { lower: result.evePowerFraction, upper: result.evePowerFraction };
    return [
      lastExport.createdAt, lastExport.action, c.seed, result.thicknessMm, c.absorptionM1,
      c.scatteringM1, c.incidentAngleDeg, c.incidentAngleSpreadDeg, c.sideLeakageFraction,
      c.endAccessFraction, c.eveOffsetM, c.eveApertureMm, c.noiseStd, c.bits,
      result.transport?.photonPackets ?? c.photonPackets, result.design || "jacket", result.bobPowerFraction,
      result.evePowerFraction, ci.lower, ci.upper,
      result.eveSideLeakagePowerFraction ?? "", result.eveEndBypassPowerFraction ?? "",
      result.bobBer, result.eveBer,
      result.transport?.outerTransmittedFraction ?? "", result.transport?.eveCapturedFraction ?? "",
      result.transport?.entryReflectedFraction ?? "", result.transport?.returnedToCoreFraction ?? "",
      result.transport?.absorbedFraction ?? "", result.transport?.truncatedFraction ?? ""
    ];
  });
  const csv = [headers, ...rows].map(row => row.map(value => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "airshield-" + lastExport.action + "-" + lastExport.createdAt.replace(/[:.]/g, "-") + ".csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  setStatus("CSV exported. Preserve it with your experiment notes.");
}

function runLocal(request) {
  const { action, config } = request;
  if (action === "run") return simulateWaterSecurity({ ...config, design: "jacket" });
  if (action === "compare") return runWaterComparison(config);
  if (action === "sweep") return runThicknessSweep(config, thicknesses);
  if (action === "initial") {
    return {
      current: simulateWaterSecurity({ ...config, design: "jacket", photonPackets: Math.min(1800, config.photonPackets) }),
      sweep: runThicknessSweep({ ...config, photonPackets: Math.min(1200, config.photonPackets) }, thicknesses)
    };
  }
  throw new Error("Unknown action: " + action);
}

function handleResult(action, config, result) {
  activeRequest = null;
  setBusy(false);
  if (action === "run") {
    renderRun(result);
    saveExport("single-run", config, [result]);
    setStatus("Experiment completed. Export the CSV to preserve this run.");
  } else if (action === "compare") {
    renderRows(result);
    renderMetrics(result[1]);
    $("interpretation").textContent =
      "Three geometries compared. The headline metrics show the air-core + water-jacket case; the table contains free-space, jacket and water-core results. These are model estimates, not measurements.";
    saveExport("geometry-comparison", config, result);
    setStatus("Geometry comparison completed.");
  } else if (action === "sweep") {
    drawChart(result);
    renderRows(result, true);
    renderSweepAssumptions(result);
    $("interpretation").textContent =
      "Thickness study completed. Each point is a separate simulation at the listed jacket thickness. Error bars show the approximate 95% Monte Carlo interval for Eve's estimated received power. Overlapping intervals or a nearly flat curve mean this model does not resolve a meaningful thickness effect at the selected coefficients.";
    saveExport("thickness-study", config, result);
    setStatus("Thickness study completed. Export the CSV to preserve all eight points.");
  } else if (action === "initial") {
    drawChart(result.sweep);
    renderRun(result.current);
    renderSweepAssumptions(result.sweep);
    saveExport("initial-thickness-study", config, result.sweep);
    setStatus("Ready. Run an experiment, compare designs or run the thickness study.");
  }
}

function onWorkerMessage(event) {
  const { id, action, result, error, progress } = event.data;
  if (id !== requestId) return;
  if (action === "progress") {
    setStatus(progress.message);
    return;
  }
  if (error) {
    activeRequest = null;
    setBusy(false);
    setStatus("Simulation failed: " + error, true);
    $("interpretation").textContent = "Simulation error: " + error;
    return;
  }
  handleResult(action, activeRequest.config, result);
}

function startWorker() {
  try {
    worker = new Worker(new URL("./water-security-worker.js", import.meta.url), { type: "module" });
    worker.addEventListener("message", onWorkerMessage);
    worker.addEventListener("error", event => {
      const pending = activeRequest;
      worker?.terminate();
      worker = null;
      if (pending) {
        setStatus("Worker unavailable; retrying in compatibility mode…");
        try {
          const result = runLocal(pending);
          handleResult(pending.action, pending.config, result);
        } catch (error) {
          setBusy(false);
          setStatus("Simulation failed: " + error.message, true);
        }
      } else {
        setBusy(false);
        setStatus("Simulation worker failed to load: " + event.message, true);
      }
    });
  } catch (error) {
    worker = null;
    setStatus("Worker unavailable; using compatibility mode.");
  }
}

function request(action) {
  if (busy) return;
  const request = { id: ++requestId, action, config: readConfig() };
  activeRequest = request;
  setBusy(true, action === "run" ? "Running current experiment…" :
    action === "compare" ? "Comparing three geometries…" :
    action === "sweep" ? "Starting thickness parameter study…" : "Preparing experiment…");
  if (worker) {
    try {
      worker.postMessage({ ...request, thicknesses });
      return;
    } catch {
      worker.terminate();
      worker = null;
    }
  }
  try {
    const result = runLocal(request);
    handleResult(action, request.config, result);
  } catch (error) {
    setBusy(false);
    setStatus("Simulation failed: " + error.message, true);
  }
}

for (const id of [...Object.keys(defaults), "photon-packets", "seed"]) {
  $(id).addEventListener("input", sync);
  $(id).addEventListener("change", sync);
}
for (const [id, value] of Object.entries(defaults)) $(id).value = value;
sync();

$("run").addEventListener("click", () => request("run"));
$("compare").addEventListener("click", () => request("compare"));
$("sweep").addEventListener("click", () => request("sweep"));
$("export").addEventListener("click", exportCsv);

startWorker();
request("initial");
