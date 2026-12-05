import { performance } from "node:perf_hooks";
import { mulberry32, prepareState, sampleMeasurementsSparse, recoverByExhaustiveSearch } from "../src/quantum.js";
import { recoverByCoordinateDescent } from "../src/analysis.js";

const DEFAULT_TRIALS = 100;
const MASTER_SEED = 20261205;
const RESTARTS = 4;

function labelFromRandom(n, random) {
  return Array.from({ length: n }, () => random() < 0.5 ? "0" : "1").join("");
}
function wilson(successes, total) {
  if (!total) return { low: 0, high: 0 };
  const z = 1.96, p = successes / total, d = 1 + z*z/total;
  const center = (p + z*z/(2*total)) / d;
  const margin = z * Math.sqrt((p*(1-p)/total) + z*z/(4*total*total)) / d;
  return { low: Math.max(0, center-margin), high: Math.min(1, center+margin) };
}
function summarize(rows) {
  const n = rows.length;
  const local = rows.filter(x => x.localCorrect).length;
  const exactRows = rows.filter(x => x.exhaustiveCorrect !== null);
  const exact = exactRows.filter(x => x.exhaustiveCorrect).length;
  const random = rows.filter(x => x.randomCorrect).length;
  return {
    trials: n,
    coordinateDescentSuccesses: local,
    coordinateDescentRate: local/n,
    coordinateDescent95CI: wilson(local,n),
    randomGuessSuccesses: random,
    randomGuessRate: random/n,
    exhaustiveTrials: exactRows.length,
    exhaustiveSuccesses: exact,
    exhaustiveRate: exactRows.length ? exact/exactRows.length : null,
    meanCoordinateEvaluations: rows.reduce((s,x)=>s+x.localEvaluations,0)/n,
    meanCoordinateMs: rows.reduce((s,x)=>s+x.localMs,0)/n,
    meanExhaustiveMs: exactRows.length ? exactRows.reduce((s,x)=>s+x.exhaustiveMs,0)/exactRows.length : null
  };
}

const configurations = [];
for (const [qubits, trials] of [[4,50],[6,50],[8,50],[10,50],[12,20],[14,10]]) configurations.push({ group:"scaling", qubits, trials, shots:2000, noise:0.01, bitAngle:0.83, phase:0.37 });
for (const shots of [250, 2000, 10000]) configurations.push({ group:"shots", qubits:6, shots, noise:0.01, bitAngle:0.83, phase:0.37 });
for (const noise of [0, 0.01, 0.05, 0.1, 0.2]) configurations.push({ group:"noise", qubits:6, shots:2000, noise, bitAngle:0.83, phase:0.37 });
for (const bitAngle of [0, 0.01, 0.05, 0.1, 0.2, 0.83, 1.57]) configurations.push({ group:"encoding-angle", qubits:6, shots:2000, noise:0.01, bitAngle, phase:0.37 });
for (const phase of [0, 0.1, 0.37, 0.8]) configurations.push({ group:"phase", qubits:6, shots:2000, noise:0.01, bitAngle:0.83, phase });

const results = [];
let trialIndex = 0;
for (const config of configurations) {
  const rows = [];
  const trialsForConfig = config.trials ?? DEFAULT_TRIALS;
  for (let t = 0; t < trialsForConfig; t++) {
    const random = mulberry32(MASTER_SEED + trialIndex * 7919);
    const secret = labelFromRandom(config.qubits, random);
    const spec = { qubits:config.qubits, baseAngle:0.61, bitAngle:config.bitAngle, phase:config.phase };
    const sparseCounts = sampleMeasurementsSparse(prepareState(secret,spec), config.shots, random, config.noise);

    const localStart = performance.now();
    const local = recoverByCoordinateDescent(sparseCounts,spec,{restarts:RESTARTS,maxPasses:config.qubits*3,random});
    const localMs = performance.now()-localStart;

    let exhaustiveCorrect = null, exhaustiveMs = null;
    if (config.qubits <= 8) {
      const exactStart = performance.now();
      const denseCounts = new Uint32Array(2 ** config.qubits);\n      for (const [outcome,count] of sparseCounts) denseCounts[outcome] = count;\n      const exact = recoverByExhaustiveSearch(denseCounts,spec);
      exhaustiveMs = performance.now()-exactStart;
      exhaustiveCorrect = exact.best?.secret === secret;
    }
    rows.push({
      localCorrect:local.best.secret===secret,
      localEvaluations:local.evaluations,
      localMs,
      randomCorrect:labelFromRandom(config.qubits,random)===secret,
      exhaustiveCorrect,
      exhaustiveMs
    });
    trialIndex++;
  }
  results.push({ ...config, trials:trialsForConfig, ...summarize(rows) });
}

const report = {
  title:"Extended parameter sweep: quantum-state label inversion toy family",
  generatedAt:"2026-12-05",
  environment:{ runtime:process.version, simulator:"classical state-vector simulation", masterSeed:MASTER_SEED, defaultTrialsPerConfiguration:DEFAULT_TRIALS, coordinateDescentRestarts:RESTARTS },
  totalConfigurations:configurations.length,
  totalTrials:trialIndex,
  results,
  caveats:[
    "These are classical simulation experiments, not quantum-hardware experiments.",
    "The attacker sees computational-basis measurement counts only; arbitrary or collective quantum measurements are not modeled.",
    "Coordinate descent is one heuristic baseline, not a comprehensive attack search.",
    "Wall-clock timings are machine-dependent; candidate evaluations and success rates are more portable.",
    "Empirical failure of an attack is not a cryptographic security proof."
  ]
};
console.log(JSON.stringify(report,null,2));
