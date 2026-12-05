import {
  generateHpsInstance, hpsStateVector, hpsXBasisProbabilities,
  hpsComputationalBasisProbabilities, hpsFidelity, canonicalizeHpsInstance,
  hpsProjectivelyEquivalent, hpsDesignBound
} from "../src/hps.js";

const configs = [
  { n: 3, m: 8, q: 8 }, { n: 4, m: 16, q: 8 },
  { n: 5, m: 24, q: 16 }, { n: 6, m: 48, q: 16 },
  { n: 7, m: 80, q: 16 }, { n: 8, m: 120, q: 32 },
  { n: 9, m: 160, q: 32 }, { n: 10, m: 240, q: 32 }
];
const seeds = Number(process.argv[2] ?? 25);
if (!Number.isInteger(seeds) || seeds < 1 || seeds > 1000) throw new RangeError("seeds must be 1..1000");
const records = [];
for (const config of configs) {
  let maxNormError = 0, maxXNormalizationError = 0, maxFidelityError = 0;
  let canonicalTermRatio = 0, uniformityFailures = 0, equivalenceFailures = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const instance = generateHpsInstance({ ...config, seed: seed * 7919 + config.n * 97 });
    const state = hpsStateVector(instance);
    let norm = 0;
    for (let i = 0; i < state.re.length; i++) norm += state.re[i] ** 2 + state.im[i] ** 2;
    maxNormError = Math.max(maxNormError, Math.abs(norm - 1));
    const xProbabilities = hpsXBasisProbabilities(instance);
    maxXNormalizationError = Math.max(maxXNormalizationError, Math.abs(xProbabilities.reduce((a,b)=>a+b,0) - 1));
    const zProbabilities = hpsComputationalBasisProbabilities(instance);
    if (zProbabilities.some(p => p !== 1 / (2 ** config.n))) uniformityFailures++;
    const canonical = canonicalizeHpsInstance(instance);
    canonicalTermRatio += canonical.m / Math.max(1, instance.m);
    if (!hpsProjectivelyEquivalent(instance, canonical)) equivalenceFailures++;
    maxFidelityError = Math.max(maxFidelityError, Math.abs(1 - hpsFidelity(instance, canonical)));
  }
  const design = hpsDesignBound({ ...config, t: 2, epsilon: 0.01 });
  records.push({ ...config, seeds, maxNormError, maxXNormalizationError, maxFidelityError, uniformityFailures, equivalenceFailures, averageCanonicalTermRatio: canonicalTermRatio / seeds, t2DesignSufficientParameters: design.sufficientParameters, t2MinimumM: design.minimumM });
}
const report = {
  experiment: "HPS mathematical consistency and parameterization audit",
  model: "classical exact state-vector simulation; no quantum adversary",
  seedCountPerConfiguration: seeds, totalInstances: seeds * configs.length, configurations: records,
  acceptance: {
    allNormsPass: records.every(r => r.maxNormError < 1e-10),
    allXDistributionsPass: records.every(r => r.maxXNormalizationError < 1e-10),
    allComputationalBasisDistributionsUniform: records.every(r => r.uniformityFailures === 0),
    allCanonicalEquivalencesPass: records.every(r => r.equivalenceFailures === 0 && r.maxFidelityError < 1e-10)
  },
  interpretation: "Simulator consistency and parameter-redundancy audit only; does not test HPS hardness."
};
console.log(JSON.stringify(report, null, 2));
if (Object.values(report.acceptance).some(value => value !== true)) process.exitCode = 1;