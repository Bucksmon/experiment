import test from "node:test";
import assert from "node:assert/strict";
import { generateHpsInstance, hpsFidelity } from "../src/hps.js";
import { publicHpsCoordinateTransform, runPublicHpsAngleRecovery } from "../src/hps-public-attack.js";

test("public coordinate transform reduces random full-row-rank architectures to [I|0]", () => {
  for (let n = 2; n <= 10; n++) {
    for (let m = 1; m <= n; m++) {
      const instance = generateHpsInstance({ n, m, q: 16, seed: n * 100 + m });
      // Retry deterministic seeds until the generated matrix has full row rank.
      let candidate = instance, transform, found = false;
      for (let seed = 1; seed <= 100; seed++) {
        candidate = generateHpsInstance({ n, m, q: 16, seed: seed * 101 + n * 7 + m });
        try { transform = publicHpsCoordinateTransform(candidate); found = true; break; } catch (error) {
          if (!String(error.message).includes("full row rank")) throw error;
        }
      }
      assert.equal(found, true);
      assert.deepEqual(Array.from(transform.transformedArchitecture), Array.from({ length: m }, (_, i) => 2 ** i));
    }
  }
});

test("coordinate transform rejects m > n and rank-deficient architecture", () => {
  assert.throws(() => publicHpsCoordinateTransform(generateHpsInstance({ n: 3, m: 4 })), RangeError);
  const deficient = { n: 3, m: 2, q: 8, architecture: new Uint32Array([1, 1]), angleIndices: new Uint32Array([1, 2]) };
  assert.throws(() => publicHpsCoordinateTransform(deficient), RangeError);
});

test("public angle recovery exactly recovers a noiseless product-state grid up to projective equivalence", () => {
  const instance = { n: 5, m: 3, q: 8, architecture: new Uint32Array([1, 2, 4]), angleIndices: new Uint32Array([1, 3, 2]) };
  const result = runPublicHpsAngleRecovery(instance, { copiesPerBasis: 1000, seed: 9 });
  assert.equal(result.transformVerified, true);
  assert.equal(result.exactProjectiveMatch, true);
  assert.ok(result.verifierFidelity > 1 - 1e-10);
});

test("public angle recovery approaches exact angles with increasing measurement copies", () => {
  const instance = { n: 4, m: 3, q: 16, architecture: new Uint32Array([3, 5, 9]), angleIndices: new Uint32Array([1, 5, 11]) };
  const low = runPublicHpsAngleRecovery(instance, { copiesPerBasis: 100, seed: 77 });
  const high = runPublicHpsAngleRecovery(instance, { copiesPerBasis: 100_000, seed: 77 });
  assert.ok(high.meanAngleErrorModuloPi < 0.01);
  assert.ok(high.verifierFidelity > 0.99);
});

test("recovery returns a valid projective state for even q angle aliases", () => {
  const instance = { n: 3, m: 2, q: 8, architecture: new Uint32Array([1, 2]), angleIndices: new Uint32Array([1, 5]) };
  const result = runPublicHpsAngleRecovery(instance, { copiesPerBasis: 2000, seed: 5 });
  assert.ok(hpsFidelity(instance, { ...instance, angleIndices: Uint32Array.from(result.recoveredAngleIndices) }) > 0.999);
});

test("recovery validates copy counts and seeds", () => {
  const instance = { n: 2, m: 1, q: 8, architecture: new Uint32Array([1]), angleIndices: new Uint32Array([2]) };
  assert.throws(() => runPublicHpsAngleRecovery(instance, { copiesPerBasis: 1 }), RangeError);
  assert.throws(() => runPublicHpsAngleRecovery(instance, { seed: -1 }), RangeError);
});
