import { generateHpsInstance } from "../src/hps.js";
import { runPublicHpsAngleRecovery } from "../src/hps-public-attack.js";

const n = Number(process.argv[2] ?? 8);
const m = Number(process.argv[3] ?? 4);
const q = Number(process.argv[4] ?? 16);
const copiesPerBasis = Number(process.argv[5] ?? 5000);
const seed = Number(process.argv[6] ?? 20261205);
if (![n, m, q, copiesPerBasis, seed].every(Number.isFinite)) throw new Error("arguments must be numeric");
if (!Number.isInteger(n) || n < 1 || n > 16 || !Number.isInteger(m) || m < 1 || m > n) {
  throw new RangeError("require 1 <= m <= n <= 16");
}
let instance;
let lastError;
for (let attempt = 0; attempt < 1000; attempt++) {
  instance = generateHpsInstance({ n, m, q, seed: (seed + attempt) >>> 0 });
  try {
    const result = runPublicHpsAngleRecovery(instance, { copiesPerBasis, seed });
    console.log(JSON.stringify({
      experiment: "Public-architecture HPS angle-recovery baseline",
      parameters: { n, m, q, copiesPerBasis, totalQuantumCopies: 2 * copiesPerBasis, seed: instance.seed },
      architecture: Array.from(instance.architecture),
      result
    }, null, 2));
    process.exit(result.transformVerified ? 0 : 1);
  } catch (error) {
    if (!String(error.message).includes("full row rank")) throw error;
    lastError = error;
  }
}
throw lastError ?? new Error("could not sample a full-row-rank architecture");
