import { mulberry32, prepareState, sampleMeasurements, recoverByExhaustiveSearch } from "./quantum.js";

const $ = (id) => document.getElementById(id);
const controls = ["qubits", "shots", "noise"];
let experiment = null;
for (const id of controls) {
  $(id).addEventListener("input", () => { $(`${id}-out`).textContent = $(id).value; });
}
function formatNumber(value) { return Number(value).toLocaleString(); }
function renderHistogram(counts) {
  const entries = [...counts].map((count, index) => ({ count, index })).filter((item) => item.count).sort((a,b) => b.count-a.count).slice(0,24);
  const max = Math.max(1, ...entries.map((item) => item.count));
  $("histogram").innerHTML = entries.map(({count,index}) => `<div class="bar" style="height:${Math.max(4, count/max*125)}px" title="${index.toString(2).padStart(experiment.qubits,"0")}: ${count}"><small>${index.toString(2).padStart(experiment.qubits,"0")}</small></div>`).join("");
}
$("run").addEventListener("click", () => {
  const qubits = Number($("qubits").value), shots = Number($("shots").value), noise = Number($("noise").value);
  const seed = Number($("seed").value);
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2147483647) { $("interpretation").textContent = "Seed must be an integer between 1 and 2147483647."; return; }
  const random = mulberry32(seed);
  const secret = Array.from({length:qubits}, () => random() < .5 ? "0" : "1").join("");
  const spec = { qubits, baseAngle:.61, bitAngle:.83, phase:.37 };
  const probabilities = prepareState(secret, spec);
  const counts = sampleMeasurements(probabilities, shots, random, noise);
  experiment = { qubits, shots, noise, secret, spec, counts };
  $("dimension").textContent = formatNumber(2 ** qubits);
  $("shot-count").textContent = formatNumber(shots);
  $("unique").textContent = counts.filter((count) => count > 0).length;
  $("secret").textContent = secret;
  $("recovered").textContent = "—"; $("tested").textContent = "—";
  $("score").textContent = "—"; $("gap").textContent = "—"; $("elapsed").textContent = "—";
  $("status").textContent = "MEASURED"; $("recover").disabled = false;
  $("interpretation").textContent = "A simulated measurement record has been generated. The recovery routine receives the public circuit family and measurement counts, then searches candidate labels.";
  renderHistogram(counts);
});
$("recover").addEventListener("click", () => {
  if (!experiment) return;
  const start = performance.now();
  const result = recoverByExhaustiveSearch(experiment.counts, experiment.spec);
  const elapsed = performance.now() - start;
  const best = result.best, gap = best && result.runnerUp ? best.logLikelihood - result.runnerUp.logLikelihood : 0;
  $("recovered").textContent = best?.secret ?? "—";
  $("tested").textContent = formatNumber(result.candidatesTested);
  $("score").textContent = best ? best.logLikelihood.toFixed(1) : "—";
  $("gap").textContent = gap.toFixed(2);
  $("elapsed").textContent = `${elapsed.toFixed(1)} ms`;
  const success = best?.secret === experiment.secret;
  $("status").textContent = success ? "LABEL RECOVERED" : "NOT RECOVERED";
  $("interpretation").textContent = `${success ? "The hidden label was recovered." : "The best-scoring candidate differs from the generated label."} This is an exhaustive-search demonstration over ${result.candidatesTested} candidates. It does not establish one-wayness: the circuit family is public, the search space is small, and no trapdoor exists.`;
});
