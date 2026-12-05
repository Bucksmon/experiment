// Reference simulator for Hamiltonian Phase States (HPS).
// Classical state-vector calculations only; not a quantum device or security proof.
import { mulberry32 } from "./quantum.js";

function assertInt(value, name, min, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer in [${min}, ${max}]`);
  }
}

function popcount32(value) {
  value >>>= 0;
  value -= (value >>> 1) & 0x55555555;
  value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
  return (((value + (value >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function validateHpsInstance(instance) {
  const { n, m, q, architecture, angleIndices } = instance ?? {};
  assertInt(n, "n", 1, 16);
  assertInt(m, "m", 0, 4096);
  assertInt(q, "q", 1, 1_000_000);
  if (!(architecture instanceof Uint32Array) || architecture.length !== m) {
    throw new TypeError("architecture must be a Uint32Array with m row masks");
  }
  if (!(angleIndices instanceof Uint32Array) || angleIndices.length !== m) {
    throw new TypeError("angleIndices must be a Uint32Array with m entries");
  }
  const mask = (2 ** n) - 1;
  for (let i = 0; i < m; i++) {
    if ((architecture[i] & ~mask) !== 0) throw new RangeError("architecture row exceeds n qubits");
    if (angleIndices[i] >= q) throw new RangeError("angle index must be smaller than q");
  }
  return instance;
}

export function generateHpsInstance(options = {}) {
  const n = options.n ?? 6;
  const m = options.m ?? 12;
  const q = options.q ?? 8;
  const seed = options.seed ?? 20261205;
  assertInt(n, "n", 1, 16);
  assertInt(seed, "seed", 0, 0xffffffff);
  assertInt(m, "m", 0, 4096);
  assertInt(q, "q", 1, 1_000_000);
  const random = mulberry32(seed);
  const architecture = new Uint32Array(m);
  const angleIndices = new Uint32Array(m);
  for (let i = 0; i < m; i++) {
    architecture[i] = Math.floor(random() * (2 ** n));
    angleIndices[i] = Math.floor(random() * q);
  }
  return { n, m, q, seed, architecture, angleIndices };
}

function phaseForBasisUnchecked(instance, basisIndex) {
  let phase = 0;
  for (let i = 0; i < instance.m; i++) {
    const eigenvalue = popcount32(instance.architecture[i] & basisIndex) % 2 === 0 ? 1 : -1;
    phase += (2 * Math.PI * instance.angleIndices[i] / instance.q) * eigenvalue;
  }
  return phase;
}

export function hpsPhaseForBasis(instance, basisIndex) {
  validateHpsInstance(instance);
  assertInt(basisIndex, "basisIndex", 0, (2 ** instance.n) - 1);
  return phaseForBasisUnchecked(instance, basisIndex);
}

export function hpsStateVector(instance) {
  validateHpsInstance(instance);
  const dimension = 2 ** instance.n;
  const scale = 1 / Math.sqrt(dimension);
  const re = new Float64Array(dimension);
  const im = new Float64Array(dimension);
  for (let x = 0; x < dimension; x++) {
    const phase = phaseForBasisUnchecked(instance, x);
    re[x] = scale * Math.cos(phase);
    im[x] = scale * Math.sin(phase);
  }
  return { re, im };
}

export function hpsFidelity(left, right) {
  validateHpsInstance(left);
  validateHpsInstance(right);
  if (left.n !== right.n) throw new RangeError("HPS states must have the same qubit count");
  const a = hpsStateVector(left);
  const b = hpsStateVector(right);
  let overlapRe = 0, overlapIm = 0;
  for (let i = 0; i < a.re.length; i++) {
    overlapRe += a.re[i] * b.re[i] + a.im[i] * b.im[i];
    overlapIm += a.re[i] * b.im[i] - a.im[i] * b.re[i];
  }
  return Math.min(1, Math.max(0, overlapRe ** 2 + overlapIm ** 2));
}

export function hpsXBasisProbabilities(instance) {
  const { re, im } = hpsStateVector(instance);
  const n = instance.n;
  const dimension = re.length;
  for (let stride = 1; stride < dimension; stride *= 2) {
    for (let base = 0; base < dimension; base += stride * 2) {
      for (let offset = 0; offset < stride; offset++) {
        const a = base + offset, b = a + stride;
        const ar = re[a], ai = im[a], br = re[b], bi = im[b];
        re[a] = ar + br; im[a] = ai + bi;
        re[b] = ar - br; im[b] = ai - bi;
      }
    }
  }
  const probabilities = new Float64Array(dimension);
  const scale = 1 / dimension;
  let total = 0;
  for (let i = 0; i < dimension; i++) {
    probabilities[i] = (re[i] ** 2 + im[i] ** 2) * scale;
    total += probabilities[i];
  }
  for (let i = 0; i < dimension; i++) probabilities[i] /= total;
  return probabilities;
}

export function sampleHpsXMeasurements(probabilities, shots, random = Math.random) {
  if (!(probabilities instanceof Float64Array) || probabilities.length < 2) {
    throw new TypeError("probabilities must be a Float64Array");
  }
  assertInt(shots, "shots", 1, 0x7fffffff);
  let total = 0;
  for (const p of probabilities) {
    if (!Number.isFinite(p) || p < 0) throw new RangeError("probabilities must be finite and nonnegative");
    total += p;
  }
  if (Math.abs(total - 1) > 1e-8) throw new RangeError("probabilities must sum to one");
  const cumulative = new Float64Array(probabilities.length);
  let running = 0;
  for (let i = 0; i < probabilities.length; i++) {
    running += probabilities[i];
    cumulative[i] = running;
  }
  const counts = new Uint32Array(probabilities.length);
  for (let shot = 0; shot < shots; shot++) {
    const x = random();
    if (!Number.isFinite(x) || x < 0 || x >= 1) throw new RangeError("random source must return values in [0, 1)");
    let lo = 0, hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (x < cumulative[mid]) hi = mid;
      else lo = mid + 1;
    }
    counts[lo]++;
  }
  return counts;
}

export function hpsDesignBound({ n, m, t, epsilon, q }) {
  assertInt(n, "n", 1);
  assertInt(t, "t", 1);
  if (!(Number.isFinite(epsilon) && epsilon > 0 && epsilon < 1)) {
    throw new RangeError("epsilon must be between 0 and 1");
  }
  assertInt(q, "q", 1);
  if (m !== undefined) assertInt(m, "m", 0);
  const minimumM = Math.ceil(2 * t * (2 * n * t + Math.log(1 / epsilon)));
  const angleDiscretizationCondition = q > 2 * t;
  const termCountCondition = m !== undefined && m >= minimumM;
  return {
    n, m: m ?? null, t, epsilon, q, minimumM,
    angleDiscretizationCondition,
    termCountCondition,
    sufficientParameters: angleDiscretizationCondition && termCountCondition,
    theorem: "TQC 2025, Theorem 5 / Corollary 6: sufficient approximate diagonal/state t-design parameter bound",
    stateDesignErrorExpression: "epsilon + O(t^2 / 2^n)",
    caveat: "The parameter check establishes the sufficient diagonal-design conditions. Corollary 6 gives a state-design error epsilon + O(t^2 / 2^n); this is not a cryptographic security certification."
  };
}

export function hpsGateEstimate(instance) {
  validateHpsInstance(instance);
  let cnotCount = 0;
  let identityTerms = 0;
  for (const row of instance.architecture) {
    const weight = popcount32(row);
    if (weight === 0) identityTerms++;
    else cnotCount += 2 * Math.max(0, weight - 1);
  }
  return {
    hadamardGates: instance.n,
    singleQubitZRotations: instance.m,
    cnotGatesWithoutParityNetworkSharing: cnotCount,
    identityTerms,
    note: "Upper-level logical gate estimate for independently parity-computing each Z-string term; excludes hardware routing, synthesis and error correction."
  };
}

/** Canonicalize HPS terms modulo global phase. Repeated Z strings combine modulo q. */
export function canonicalizeHpsInstance(instance) {
  validateHpsInstance(instance);
  const combined = new Map();
  for (let i = 0; i < instance.m; i++) {
    const mask = instance.architecture[i];
    if (mask === 0) continue;
    combined.set(mask, ((combined.get(mask) ?? 0) + instance.angleIndices[i]) % instance.q);
  }
  const terms = [...combined.entries()].filter(([, angle]) => angle !== 0).sort(([a], [b]) => a - b);
  return { n: instance.n, m: terms.length, q: instance.q, architecture: Uint32Array.from(terms, ([mask]) => mask), angleIndices: Uint32Array.from(terms, ([, angle]) => angle) };
}

export function hpsProjectiveKey(instance) {
  const c = canonicalizeHpsInstance(instance);
  return c.n + ':' + c.q + ':' + Array.from(c.architecture).map((mask, i) => mask.toString(16) + '@' + c.angleIndices[i]).join(',');
}

export function hpsProjectivelyEquivalent(left, right) {
  if (left?.n !== right?.n || left?.q !== right?.q) return false;
  return hpsProjectiveKey(left) === hpsProjectiveKey(right);
}

export function hpsComputationalBasisProbabilities(instance) {
  validateHpsInstance(instance);
  return new Float64Array(2 ** instance.n).fill(1 / (2 ** instance.n));
}
