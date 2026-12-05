import { analyzeMeasurementFamily, runAttackTrials } from "../src/analysis.js";

const qubits = Number(process.argv[2] ?? 6);
const trials = Number(process.argv[3] ?? 20);
const shots = Number(process.argv[4] ?? 3000);
if (!Number.isInteger(qubits) || qubits < 2 || qubits > 8) throw new Error("qubits must be between 2 and 8 for full family analysis");
if (!Number.isInteger(trials) || trials < 1 || trials > 1000) throw new Error("trials must be between 1 and 1000");
if (!Number.isInteger(shots) || shots < 100) throw new Error("shots must be at least 100");

const spec = { qubits, baseAngle: 0.61, bitAngle: 0.83, phase: 0.37 };
const family = analyzeMeasurementFamily(spec);
const attack = runAttackTrials({ qubits, trials, shots, seed: 20261205, noise: 0.01, restarts: 8 });
console.log(JSON.stringify({
  experiment: "public quantum-state family identifiability and classical inversion audit",
  model: "ideal state-vector simulation on a classical computer",
  family,
  attack,
  conclusion: "Empirical diagnostic only. A successful heuristic attack refutes hardness for these tested instances; a failed attack does not establish hardness."
}, null, 2));
