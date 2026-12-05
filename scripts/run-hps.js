import { generateHpsInstance, hpsDesignBound, hpsGateEstimate, hpsXBasisProbabilities, sampleHpsXMeasurements } from "../src/hps.js";
import { mulberry32 } from "../src/quantum.js";

const n = Number(process.argv[2] ?? 6);
const m = Number(process.argv[3] ?? 24);
const q = Number(process.argv[4] ?? 16);
const shots = Number(process.argv[5] ?? 5000);
const t = Number(process.argv[6] ?? 2);
if (![n,m,q,shots,t].every(Number.isFinite)) throw new Error("all arguments must be numeric");

const instance = generateHpsInstance({ n, m, q, seed: 20261205 });
const probabilities = hpsXBasisProbabilities(instance);
const counts = sampleHpsXMeasurements(probabilities, shots, mulberry32(20261205));
const nonzero = Array.from(counts).filter(x => x > 0).length;
const design = hpsDesignBound({ n, m, t, epsilon: 0.01, q });
console.log(JSON.stringify({
  experiment: "Hamiltonian Phase State reference simulator",
  model: "classical state-vector and Walsh-Hadamard simulation; not quantum hardware",
  parameters: { n, m, q, shots, t },
  xBasis: {
    outcomes: counts.length,
    observedDistinctOutcomes: nonzero,
    shotsObserved: counts.reduce((a,b)=>a+b,0),
    largestOutcomeProbability: Math.max(...probabilities)
  },
  designBound: design,
  logicalGateEstimate: hpsGateEstimate(instance),
  securityStatus: "no security claim; reproduces the HPS state family and theorem-derived parameter diagnostic only"
}, null, 2));
