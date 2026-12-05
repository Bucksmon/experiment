import {
  generateHpsInstance, hpsFidelity, hpsXBasisProbabilities,
  sampleHpsXMeasurements, hpsDesignBound, hpsGateEstimate
} from "./hps.js";
import { mulberry32 } from "./quantum.js";

const $ = (id) => document.getElementById(id);
const controls = ["n", "m", "q", "t", "shots"];
for (const id of controls) {
  $(id).addEventListener("input", () => { $(`${id}-out`).textContent = Number($(id).value).toLocaleString(); });
}

function renderHistogram(counts) {
  const entries = Array.from(counts, (count, index) => ({ count, index }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 28);
  const max = Math.max(1, ...entries.map((item) => item.count));
  $("histogram").innerHTML = entries.map(({ count, index }) =>
    `<div class="bar" style="height:${Math.max(4, count / max * 125)}px" title="X outcome ${index.toString(2).padStart(Number($("n").value), "0")}: ${count}"><small>${index.toString(2).padStart(Number($("n").value), "0")}</small></div>`
  ).join("");
}

$("run").addEventListener("click", () => {
  const n = Number($("n").value), m = Number($("m").value);
  const q = Number($("q").value), t = Number($("t").value);
  const shots = Number($("shots").value), seed = Number($("seed").value);
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2147483647) {
    $("design-note").textContent = "Seed must be an integer between 1 and 2147483647.";
    return;
  }

  const instance = generateHpsInstance({ n, m, q, seed });
  const probabilities = hpsXBasisProbabilities(instance);
  const counts = sampleHpsXMeasurements(probabilities, shots, mulberry32(seed ^ 0x5f3759df));
  const design = hpsDesignBound({ n, m, t, epsilon: 0.01, q });
  const gates = hpsGateEstimate(instance);

  const candidate = {
    ...instance,
    architecture: new Uint32Array(instance.architecture),
    angleIndices: new Uint32Array(instance.angleIndices)
  };
  let changed = false;
  for (let i = 0; i < candidate.m; i++) {
    if (candidate.architecture[i] !== 0) {
      candidate.angleIndices[i] = (candidate.angleIndices[i] + 1) % q;
      changed = true;
      break;
    }
  }
  if (!changed && candidate.m > 0 && q > 1) {
    candidate.angleIndices[0] = (candidate.angleIndices[0] + 1) % q;
    changed = true;
  }
  const fidelity = changed ? hpsFidelity(instance, candidate) : 1;

  $("dimension").textContent = (2 ** n).toLocaleString();
  $("terms").textContent = m.toLocaleString();
  $("unique").textContent = counts.filter((x) => x > 0).length.toLocaleString();
  renderHistogram(counts);

  $("minimum-m").textContent = design.minimumM.toLocaleString();
  $("actual-m").textContent = m.toLocaleString();
  $("angle-condition").textContent = design.angleDiscretizationCondition ? "PASS" : "FAIL";
  $("design-status").textContent = design.sufficientParameters ? "BOUND SATISFIED" : "BOUND NOT MET";
  $("design-note").textContent = `At ε = 0.01, the term-count condition is ${design.termCountCondition ? "satisfied" : "not satisfied"} and q > 2t is ${design.angleDiscretizationCondition ? "satisfied" : "not satisfied"}. The theorem gives a sufficient approximate-design condition, not a security certification.`;

  $("fidelity").textContent = fidelity.toFixed(6);
  $("changed").textContent = changed ? "1" : "0";
  $("cnots").textContent = gates.cnotGatesWithoutParityNetworkSharing.toLocaleString();
  $("verify-status").textContent = changed ? "PERTURBED CANDIDATE" : "NO PERTURBATION";
  $("verify-note").textContent = changed
    ? `One phase-grid index was changed. Exact projective-verifier acceptance probability for this candidate is ${fidelity.toFixed(6)}. This is a state-overlap calculation, not an empirical cryptographic attack.`
    : "No nontrivial perturbation was possible for these settings (m = 0 or q = 1).";
});
