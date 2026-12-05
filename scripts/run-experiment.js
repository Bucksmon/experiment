import { mulberry32, prepareState, sampleMeasurements, recoverByExhaustiveSearch } from "../src/quantum.js";

const qubits = Number(process.argv[2] ?? 6);
const shots = Number(process.argv[3] ?? 5000);
if (!Number.isInteger(qubits) || qubits < 2 || qubits > 12) throw new Error("qubits must be between 2 and 12");
if (!Number.isInteger(shots) || shots < 100) throw new Error("shots must be at least 100");
const random = mulberry32(20261205);
const secret = Array.from({ length: qubits }, () => random() < .5 ? "0" : "1").join("");
const spec = { qubits, baseAngle: .61, bitAngle: .83, phase: .37 };
const counts = sampleMeasurements(prepareState(secret, spec), shots, random, .01);
const started = performance.now();
const result = recoverByExhaustiveSearch(counts, spec);
const elapsedMs = performance.now() - started;
console.log(JSON.stringify({
  experiment: "finite-shot quantum-state label inversion",
  model: "ideal state-vector circuit simulated classically",
  qubits, hilbertSpaceDimension: 2 ** qubits, shots,
  secretLabel: secret, recoveredLabel: result.best?.secret,
  recovered: result.best?.secret === secret,
  candidatesTested: result.candidatesTested,
  searchComplete: result.searchComplete,
  elapsedMs: Number(elapsedMs.toFixed(3)),
  securityClaim: "none; exploratory toy benchmark only"
}, null, 2));
