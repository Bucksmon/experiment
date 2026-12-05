// Small pure-JavaScript state-vector simulator for exploratory experiments.
// This is a classical simulation of an ideal circuit, not quantum hardware.
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function applyRY(re, im, qubit, theta) {
  const stride = 2 ** qubit, c = Math.cos(theta / 2), s = Math.sin(theta / 2);
  for (let base = 0; base < re.length; base += stride * 2) {
    for (let offset = 0; offset < stride; offset++) {
      const a = base + offset, b = a + stride;
      const ar = re[a], ai = im[a], br = re[b], bi = im[b];
      re[a] = c * ar - s * br; im[a] = c * ai - s * bi;
      re[b] = s * ar + c * br; im[b] = s * ai + c * bi;
    }
  }
}

function applyRZ(re, im, qubit, theta) {
  const stride = 2 ** qubit, c = Math.cos(theta / 2), s = Math.sin(theta / 2);
  for (let i = 0; i < re.length; i++) {
    if ((i & stride) === 0) {
      const r = re[i], v = im[i]; re[i] = c * r + s * v; im[i] = c * v - s * r;
    } else {
      const r = re[i], v = im[i]; re[i] = c * r - s * v; im[i] = c * v + s * r;
    }
  }
}

function applyCNOT(re, im, control, target) {
  const cMask = 2 ** control, tMask = 2 ** target;
  for (let i = 0; i < re.length; i++) {
    if ((i & cMask) !== 0 && (i & tMask) === 0) {
      const j = i | tMask;
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
}

export function validateSecret(secret, qubits) {
  if (typeof secret !== "string" || !new RegExp(`^[01]{${qubits}}$`).test(secret)) {
    throw new TypeError(`secret must be a ${qubits}-bit binary string`);
  }
  return secret;
}

export function prepareState(secret, spec = {}) {
  const qubits = spec.qubits ?? secret.length;
  if (!Number.isInteger(qubits) || qubits < 1 || qubits > 16) throw new RangeError("qubits must be between 1 and 16");
  validateSecret(secret, qubits);
  const re = new Float64Array(2 ** qubits), im = new Float64Array(2 ** qubits);
  re[0] = 1;
  const baseAngle = spec.baseAngle ?? 0.61;
  const bitAngle = spec.bitAngle ?? 0.83;
  const phase = spec.phase ?? 0.37;
  for (let q = 0; q < qubits; q++) {
    const bit = Number(secret[q]);
    applyRY(re, im, q, baseAngle + bit * bitAngle + (q % 3) * 0.11);
    applyRZ(re, im, q, phase * (q + 1));
  }
  for (let q = 0; q < qubits - 1; q++) applyCNOT(re, im, q, q + 1);
  for (let q = 0; q < qubits; q++) applyRY(re, im, q, 0.19 + (q % 2) * 0.13);
  const probabilities = new Float64Array(re.length);
  let total = 0;
  for (let i = 0; i < re.length; i++) { probabilities[i] = re[i] ** 2 + im[i] ** 2; total += probabilities[i]; }
  for (let i = 0; i < probabilities.length; i++) probabilities[i] /= total;
  return probabilities;
}

export function sampleMeasurements(probabilities, shots, random = Math.random, noise = 0) {
  if (!Number.isInteger(shots) || shots < 1) throw new RangeError("shots must be a positive integer");
  if (!(noise >= 0 && noise <= 1)) throw new RangeError("noise must be between 0 and 1");
  const cumulative = new Float64Array(probabilities.length);
  let sum = 0;
  for (let i = 0; i < probabilities.length; i++) { sum += probabilities[i]; cumulative[i] = sum; }
  const counts = new Uint32Array(probabilities.length);
  for (let shot = 0; shot < shots; shot++) {
    const x = random();
    let lo = 0, hi = cumulative.length - 1;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (x <= cumulative[mid]) hi = mid; else lo = mid + 1; }
    let outcome = lo;
    if (noise > 0) {
      for (let bit = 0; bit < Math.log2(probabilities.length); bit++) {
        if (random() < noise) outcome ^= 2 ** bit;
      }
    }
    counts[outcome]++;
  }
  return counts;
}

export function sampleMeasurementsSparse(probabilities, shots, random = Math.random, noise = 0) {
  if (!Number.isInteger(shots) || shots < 1) throw new RangeError("shots must be a positive integer");
  if (!(noise >= 0 && noise <= 1)) throw new RangeError("noise must be between 0 and 1");
  const cumulative = new Float64Array(probabilities.length);
  let sum = 0;
  for (let i = 0; i < probabilities.length; i++) { sum += probabilities[i]; cumulative[i] = sum; }
  const counts = new Map();
  for (let shot = 0; shot < shots; shot++) {
    const x = random();
    let lo = 0, hi = cumulative.length - 1;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (x <= cumulative[mid]) hi = mid; else lo = mid + 1; }
    let outcome = lo;
    if (noise > 0) {
      for (let bit = 0; bit < Math.log2(probabilities.length); bit++) {
        if (random() < noise) outcome ^= 2 ** bit;
      }
    }
    counts.set(outcome, (counts.get(outcome) ?? 0) + 1);
  }
  return counts;
}

export function scoreCandidate(probabilities, counts) {
  let score = 0, shots = 0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i]) score += counts[i] * Math.log(Math.max(probabilities[i], 1e-15));
    shots += counts[i];
  }
  return { logLikelihood: score, shots };
}

/**
 * Score a public candidate directly from observed basis outcomes without
 * constructing its full 2^n probability vector.
 *
 * The circuit's nearest-neighbour CNOT chain admits a bond-dimension-2
 * transfer-matrix contraction. Each observed outcome is evaluated in O(n)
 * arithmetic operations, so scoring a sparse count histogram is O(n * k),
 * where k is the number of distinct observed outcomes.
 */
export function scoreCandidateStructured(secret, counts, spec = {}) {
  const qubits = spec.qubits ?? secret.length;
  if (!Number.isInteger(qubits) || qubits < 1 || qubits > 16) throw new RangeError("qubits must be between 1 and 16");
  validateSecret(secret, qubits);
  if (!(counts instanceof Map) && counts.length !== 2 ** qubits) throw new RangeError("counts length must equal 2^qubits");

  const baseAngle = spec.baseAngle ?? 0.61;
  const bitAngle = spec.bitAngle ?? 0.83;
  const phase = spec.phase ?? 0.37;
  let logLikelihood = 0, shots = 0, distinctOutcomes = 0;

  const entries = counts instanceof Map ? counts.entries() : Array.from(counts, (count, outcome) => [outcome, count]).filter((entry) => entry[1] > 0);
  for (const [outcome, count] of entries) {
    distinctOutcomes++;
    let stateRe = [1, 0], stateIm = [0, 0];

    for (let q = 0; q < qubits; q++) {
      const bit = Number(secret[q]);
      const theta = baseAngle + bit * bitAngle + (q % 3) * 0.11;
      const phi = phase * (q + 1);
      const finalTheta = 0.19 + (q % 2) * 0.13;
      const c0 = Math.cos(theta / 2), s0 = Math.sin(theta / 2);
      const cp = Math.cos(phi / 2), sp = Math.sin(phi / 2);
      const cf = Math.cos(finalTheta / 2), sf = Math.sin(finalTheta / 2);
      const measuredBit = Math.floor(outcome / (2 ** q)) % 2;
      const nextRe = [0, 0], nextIm = [0, 0];

      for (let previous = 0; previous < 2; previous++) {
        for (let current = 0; current < 2; current++) {
          const inputBit = current ^ previous;
          const alphaRe = inputBit === 0 ? c0 * cp : s0 * cp;
          const alphaIm = inputBit === 0 ? -c0 * sp : s0 * sp;
          const rotation = measuredBit === 0
            ? (current === 0 ? cf : -sf)
            : (current === 0 ? sf : cf);
          const productRe = stateRe[previous] * alphaRe - stateIm[previous] * alphaIm;
          const productIm = stateRe[previous] * alphaIm + stateIm[previous] * alphaRe;
          nextRe[current] += productRe * rotation;
          nextIm[current] += productIm * rotation;
        }
      }
      stateRe = nextRe;
      stateIm = nextIm;
    }

    const probability = stateRe[0] ** 2 + stateIm[0] ** 2 + stateRe[1] ** 2 + stateIm[1] ** 2
      + 2 * (stateRe[0] * stateRe[1] + stateIm[0] * stateIm[1]);
    logLikelihood += count * Math.log(Math.max(probability, 1e-15));
    shots += count;
  }
  return { logLikelihood, shots, distinctOutcomes };
}

export function recoverByExhaustiveSearch(counts, spec, maxCandidates = 65536) {
  const qubits = spec.qubits;
  const total = 2 ** qubits;
  const limit = Math.min(total, maxCandidates);
  const ranked = [];
  for (let candidate = 0; candidate < limit; candidate++) {
    const secret = candidate.toString(2).padStart(qubits, "0");
    const probabilities = prepareState(secret, spec);
    ranked.push({ secret, ...scoreCandidate(probabilities, counts) });
  }
  ranked.sort((a, b) => b.logLikelihood - a.logLikelihood);
  return {
    best: ranked[0] ?? null,
    runnerUp: ranked[1] ?? null,
    candidatesTested: limit,
    searchComplete: limit === total
  };
}
