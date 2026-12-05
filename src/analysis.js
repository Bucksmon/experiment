import { mulberry32, prepareState, sampleMeasurements, scoreCandidateStructured } from "./quantum.js";

function randomLabel(qubits, random) {
  return Array.from({ length: qubits }, () => random() < 0.5 ? "0" : "1").join("");
}

function scoreLabel(label, counts, spec) {
  return scoreCandidateStructured(label, counts, spec).logLikelihood;
}

/**
 * Multi-start one-bit-flip hill climbing. This is a deliberately simple
 * classical attack baseline, not a claim that it is the strongest attack.
 */
export function recoverByCoordinateDescent(counts, spec, options = {}) {
  const qubits = spec.qubits;
  const restarts = options.restarts ?? 8;
  const maxPasses = options.maxPasses ?? qubits * 4;
  const random = options.random ?? Math.random;
  if (!Number.isInteger(restarts) || restarts < 1) throw new RangeError("restarts must be a positive integer");
  if (!Number.isInteger(maxPasses) || maxPasses < 1) throw new RangeError("maxPasses must be a positive integer");

  let evaluations = 0;
  let best = null;
  for (let restart = 0; restart < restarts; restart++) {
    let label = randomLabel(qubits, random);
    let score = scoreLabel(label, counts, spec);
    evaluations++;
    let changed = true, passes = 0;
    while (changed && passes < maxPasses) {
      changed = false;
      passes++;
      let passBestLabel = label, passBestScore = score;
      for (let bit = 0; bit < qubits; bit++) {
        const candidate = label.slice(0, bit) + (label[bit] === "0" ? "1" : "0") + label.slice(bit + 1);
        const candidateScore = scoreLabel(candidate, counts, spec);
        evaluations++;
        if (candidateScore > passBestScore + 1e-10) {
          passBestLabel = candidate;
          passBestScore = candidateScore;
        }
      }
      if (passBestLabel !== label) {
        label = passBestLabel;
        score = passBestScore;
        changed = true;
      }
    }
    if (!best || score > best.logLikelihood) best = { secret: label, logLikelihood: score, passes, restart };
  }
  return { best, evaluations, restarts, attack: "multi-start one-bit coordinate descent" };
}

/**
 * Exhaustively evaluates the public family for small n. Exact/near collisions
 * are based on rounded measurement distributions, not quantum-state identity.
 */
export function analyzeMeasurementFamily(spec, options = {}) {
  const qubits = spec.qubits;
  const maxQubits = options.maxQubits ?? 8;
  if (!Number.isInteger(qubits) || qubits < 1 || qubits > maxQubits) {
    throw new RangeError(`family analysis supports 1..${maxQubits} qubits`);
  }
  const total = 2 ** qubits;
  const tolerance = options.collisionTolerance ?? 1e-10;
  const distributions = [];
  const buckets = new Map();
  let collisionPairs = 0;
  let minL1 = Infinity;
  let minPair = null;

  for (let value = 0; value < total; value++) {
    const label = value.toString(2).padStart(qubits, "0");
    const probabilities = prepareState(label, spec);
    distributions.push(probabilities);
    const key = Array.from(probabilities, (p) => Math.round(p / tolerance)).join(",");
    const previous = buckets.get(key) ?? [];
    for (const other of previous) {
      collisionPairs++;
      if (!minPair) minPair = [other, label];
    }
    previous.push(label);
    buckets.set(key, previous);
  }

  for (let a = 0; a < total; a++) {
    for (let b = a + 1; b < total; b++) {
      let distance = 0;
      for (let k = 0; k < distributions[a].length; k++) {
        distance += Math.abs(distributions[a][k] - distributions[b][k]);
      }
      if (distance < minL1) {
        minL1 = distance;
        minPair = [
          a.toString(2).padStart(qubits, "0"),
          b.toString(2).padStart(qubits, "0")
        ];
      }
    }
  }

  return {
    qubits,
    labelsAnalyzed: total,
    collisionTolerance: tolerance,
    collisionPairs,
    minimumL1Distance: minL1,
    closestPair: minPair,
    interpretation: collisionPairs
      ? "At least one pair has indistinguishable rounded computational-basis distributions at the configured tolerance."
      : "No rounded-distribution collisions were found at the configured tolerance; this does not prove cryptographic one-wayness."
  };
}

export function runAttackTrials(options = {}) {
  const qubits = options.qubits ?? 6;
  const shots = options.shots ?? 3000;
  const trials = options.trials ?? 20;
  const seed = options.seed ?? 20261205;
  const noise = options.noise ?? 0.01;
  const restarts = options.restarts ?? 8;
  const spec = { qubits, baseAngle: 0.61, bitAngle: 0.83, phase: 0.37 };
  const random = mulberry32(seed);
  let localSuccesses = 0;
  let totalEvaluations = 0;
  const records = [];

  for (let trial = 0; trial < trials; trial++) {
    const secret = randomLabel(qubits, random);
    const counts = sampleMeasurements(prepareState(secret, spec), shots, random, noise);
    const result = recoverByCoordinateDescent(counts, spec, {
      restarts,
      random
    });
    const success = result.best.secret === secret;
    if (success) localSuccesses++;
    totalEvaluations += result.evaluations;
    records.push({
      trial,
      recovered: success,
      evaluations: result.evaluations,
      recoveredLabel: result.best.secret
    });
  }

  return {
    qubits, shots, trials, seed, noise, restarts,
    localAttackSuccesses: localSuccesses,
    localAttackSuccessRate: localSuccesses / trials,
    averageCandidateEvaluations: totalEvaluations / trials,
    exhaustiveSearchSpace: 2 ** qubits,
    records
  };
}
