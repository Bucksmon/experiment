// Public-architecture HPS attack baseline.
// Simulates only separable X/Y measurements on independently supplied copies.
// It does not give the learner state-vector amplitudes.
import { mulberry32 } from "./quantum.js";
import { validateHpsInstance, hpsFidelity } from "./hps.js";

function parity32(x) {
  x >>>= 0;
  x ^= x >>> 16; x ^= x >>> 8; x ^= x >>> 4;
  return (0x6996 >>> (x & 15)) & 1;
}

function rankAndPivotColumns(rows, n) {
  const a = rows.map(x => x >>> 0);
  const pivots = [];
  let pivotRow = 0;
  for (let col = 0; col < n && pivotRow < a.length; col++) {
    let selected = pivotRow;
    while (selected < a.length && ((a[selected] >>> col) & 1) === 0) selected++;
    if (selected === a.length) continue;
    [a[pivotRow], a[selected]] = [a[selected], a[pivotRow]];
    for (let r = 0; r < a.length; r++) {
      if (r !== pivotRow && ((a[r] >>> col) & 1)) a[r] ^= a[pivotRow];
    }
    pivots.push(col);
    pivotRow++;
  }
  return { rank: pivotRow, pivots };
}

function invertBinaryMatrix(rows, size) {
  const left = rows.map(x => x >>> 0);
  const right = Array.from({ length: size }, (_, i) => 2 ** i);
  for (let col = 0; col < size; col++) {
    let pivot = col;
    while (pivot < size && ((left[pivot] >>> col) & 1) === 0) pivot++;
    if (pivot === size) throw new RangeError("pivot block is singular");
    [left[col], left[pivot]] = [left[pivot], left[col]];
    [right[col], right[pivot]] = [right[pivot], right[col]];
    for (let r = 0; r < size; r++) {
      if (r !== col && ((left[r] >>> col) & 1)) {
        left[r] ^= left[col];
        right[r] ^= right[col];
      }
    }
  }
  return right;
}

function multiplyBinaryRowsByColumns(rows, columns) {
  return rows.map(row => {
    let mask = 0;
    for (let j = 0; j < columns.length; j++) {
      if (parity32(row & columns[j])) mask |= 2 ** j;
    }
    return mask >>> 0;
  });
}

/**
 * Find an invertible binary coordinate transform R with A R = [I_m | 0].
 * Returned columns encode R. This exists iff A has full row rank.
 */
export function publicHpsCoordinateTransform(instance) {
  validateHpsInstance(instance);
  const { n, m, architecture } = instance;
  if (m > n) throw new RangeError("public full-row-rank reduction requires m <= n");
  const rows = Array.from(architecture);
  const { rank, pivots } = rankAndPivotColumns(rows, n);
  if (rank !== m) throw new RangeError("public architecture must have full row rank");
  const pivotSet = new Set(pivots);
  const permutation = [...pivots, ...Array.from({ length: n }, (_, i) => i).filter(i => !pivotSet.has(i))];
  const permutedRows = rows.map(row => {
    let value = 0;
    for (let j = 0; j < n; j++) if ((row >>> permutation[j]) & 1) value |= 2 ** j;
    return value >>> 0;
  });
  const pivotBlock = permutedRows.map(row => row & ((2 ** m) - 1));
  const inverse = invertBinaryMatrix(pivotBlock, m);
  const columnsPermuted = [];
  for (let j = 0; j < m; j++) columnsPermuted.push(inverse.reduce((mask, row, i) => ((row >>> j) & 1) ? mask | (2 ** i) : mask, 0) >>> 0);
  for (let j = m; j < n; j++) {
    const freeColumn = j;
    const cColumn = permutedRows.reduce((mask, row, i) => ((row >>> freeColumn) & 1) ? mask | (2 ** i) : mask, 0);
    const top = inverse.reduce((mask, row, i) => parity32(row & cColumn) ? mask | (2 ** i) : mask, 0);
    columnsPermuted.push((top | (2 ** j)) >>> 0);
  }
  const columnsOriginal = columnsPermuted.map(mask => {
    let original = 0;
    for (let j = 0; j < n; j++) if ((mask >>> j) & 1) original |= 2 ** permutation[j];
    return original >>> 0;
  });
  const transformedRows = multiplyBinaryRowsByColumns(rows, columnsOriginal);
  const expected = rows.map((_, i) => 2 ** i);
  if (transformedRows.some((row, i) => row !== expected[i])) {
    throw new Error("internal error: coordinate transform did not reduce A to [I|0]");
  }
  return { n, m, columns: Uint32Array.from(columnsOriginal), transformedArchitecture: Uint32Array.from(transformedRows) };
}

function samplePlus(probability, random) {
  return random() < probability ? 1 : -1;
}

function angleDistanceModuloPi(a, b) {
  const pi = Math.PI;
  let d = Math.abs(((a - b) % pi + pi) % pi);
  return Math.min(d, pi - d);
}

/**
 * Simulate the public-architecture product-state learner.
 * X and Y measurements use separate batches of copies. All target qubits
 * are measured in the same basis per copy, so no copy is measured twice.
 */
export function runPublicHpsAngleRecovery(instance, options = {}) {
  validateHpsInstance(instance);
  const { n, m, q, angleIndices } = instance;
  const copiesPerBasis = options.copiesPerBasis ?? 2000;
  const seed = options.seed ?? 424242;
  const readoutFlipX = options.readoutFlipX ?? 0;
  const readoutFlipY = options.readoutFlipY ?? 0;
  for (const [name, value] of [["readoutFlipX", readoutFlipX], ["readoutFlipY", readoutFlipY]]) {
    if (!Number.isFinite(value) || value < 0 || value > 0.5) throw new RangeError(`${name} must be in [0, 0.5]`);
  }
  if (!Number.isSafeInteger(copiesPerBasis) || copiesPerBasis < 2) {
    throw new RangeError("copiesPerBasis must be an integer >= 2");
  }
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError("seed must be an integer in [0, 2^32-1]");
  }
  const transform = publicHpsCoordinateTransform(instance);
  const random = mulberry32(seed);
  const xSums = new Float64Array(m);
  const ySums = new Float64Array(m);
  const thetaTrue = Array.from(angleIndices, k => (2 * Math.PI * k) / q);
  const xProbabilities = thetaTrue.map(theta => (1 + (1 - 2 * readoutFlipX) * Math.cos(2 * theta)) / 2);
  const yProbabilities = thetaTrue.map(theta => (1 + (1 - 2 * readoutFlipY) * (-Math.sin(2 * theta))) / 2);
  for (let shot = 0; shot < copiesPerBasis; shot++) {
    for (let j = 0; j < m; j++) xSums[j] += samplePlus(xProbabilities[j], random);
    for (let j = 0; j < m; j++) ySums[j] += samplePlus(yProbabilities[j], random);
  }
  const recoveredAngles = [];
  const recoveredAngleIndices = [];
  const errors = [];
  for (let j = 0; j < m; j++) {
    const xMean = xSums[j] / copiesPerBasis;
    const yMean = ySums[j] / copiesPerBasis;
    // For exp(i theta Z)|+>, <X>=cos(2theta), <Y>=-sin(2theta).
    const estimatedTheta = ((Math.atan2(-yMean, xMean) / 2) % Math.PI + Math.PI) % Math.PI;
    let bestIndex = 0, bestError = Infinity;
    for (let k = 0; k < q; k++) {
      const candidate = (2 * Math.PI * k) / q;
      const error = angleDistanceModuloPi(estimatedTheta, candidate);
      if (error < bestError) { bestError = error; bestIndex = k; }
    }
    recoveredAngles.push(estimatedTheta);
    recoveredAngleIndices.push(bestIndex);
    errors.push(bestError);
  }
  const candidate = { n, m, q, architecture: new Uint32Array(instance.architecture), angleIndices: Uint32Array.from(recoveredAngleIndices) };
  const exactProjectiveMatch = hpsFidelity(instance, candidate) > 1 - 1e-10;
  return {
    model: "public architecture; full row rank; m <= n; separable X/Y measurements; no state-vector access",
    copiesPerBasis,
    readoutFlipX,
    readoutFlipY,
    totalQuantumCopies: 2 * copiesPerBasis,
    transformVerified: true,
    transformedArchitecture: Array.from(transform.transformedArchitecture),
    trueAngleIndices: Array.from(angleIndices),
    recoveredAngleIndices,
    maxAngleErrorModuloPi: Math.max(0, ...errors),
    meanAngleErrorModuloPi: errors.reduce((a, b) => a + b, 0) / Math.max(1, m),
    exactProjectiveMatch,
    verifierFidelity: hpsFidelity(instance, candidate),
    caveat: "Classical Monte Carlo simulation of the paper's public-architecture reduction and local Pauli measurements; not a hardware experiment. The paper's Lemma 13 states efficient learnability in this regime."
  };
}
