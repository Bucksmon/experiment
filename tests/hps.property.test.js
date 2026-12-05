import test from "node:test";
import assert from "node:assert/strict";
import {
  generateHpsInstance, validateHpsInstance, hpsPhaseForBasis, hpsStateVector,
  hpsFidelity, hpsXBasisProbabilities, sampleHpsXMeasurements, hpsDesignBound,
  canonicalizeHpsInstance, hpsProjectivelyEquivalent, hpsProjectiveKey,
  hpsComputationalBasisProbabilities
} from "../src/hps.js";
import { mulberry32 } from "../src/quantum.js";

const close = (a, b, tolerance = 1e-10) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
const permuteRows = (instance, permutation) => ({
  ...instance,
  architecture: Uint32Array.from(permutation, i => instance.architecture[i]),
  angleIndices: Uint32Array.from(permutation, i => instance.angleIndices[i])
});

// 8 dimensions x 5 independent deterministic seeds = 40 separate property tests.
for (let n = 1; n <= 8; n++) {
  for (let seed = 1; seed <= 5; seed++) {
    test(`property: normalization, X probabilities and fidelity invariants (n=${n}, seed=${seed})`, () => {
      const instance = generateHpsInstance({ n, m: 3 * n + seed, q: 16, seed: n * 1009 + seed });
      const state = hpsStateVector(instance);
      let norm = 0;
      for (let i = 0; i < state.re.length; i++) norm += state.re[i] ** 2 + state.im[i] ** 2;
      close(norm, 1, 1e-12);
      const x = hpsXBasisProbabilities(instance);
      close(x.reduce((a, b) => a + b, 0), 1, 1e-12);
      assert.ok(x.every(p => Number.isFinite(p) && p >= 0 && p <= 1));
      close(hpsFidelity(instance, instance), 1, 1e-12);
      close(hpsFidelity(instance, instance), hpsFidelity(instance, instance), 0);
    });
  }
}

for (let n = 2; n <= 9; n++) {
  test(`property: row permutation preserves the state (n=${n})`, () => {
    const instance = generateHpsInstance({ n, m: 4 * n + 3, q: 32, seed: 9000 + n });
    const permutation = Array.from({ length: instance.m }, (_, i) => instance.m - i - 1);
    const permuted = permuteRows(instance, permutation);
    close(hpsFidelity(instance, permuted), 1, 1e-10);
    assert.equal(hpsProjectiveKey(instance), hpsProjectiveKey(permuted));
  });
}

for (let n = 1; n <= 8; n++) {
  test(`property: canonicalization preserves state and is idempotent (n=${n})`, () => {
    const instance = generateHpsInstance({ n, m: 80, q: 16, seed: 12345 + n });
    const canonical = canonicalizeHpsInstance(instance);
    const twice = canonicalizeHpsInstance(canonical);
    assert.ok(hpsProjectivelyEquivalent(instance, canonical));
    close(hpsFidelity(instance, canonical), 1, 1e-10);
    assert.deepEqual([...canonical.architecture], [...twice.architecture]);
    assert.deepEqual([...canonical.angleIndices], [...twice.angleIndices]);
  });
}

for (let n = 1; n <= 8; n++) {
  test(`property: computational basis remains uniform (n=${n})`, () => {
    const instance = generateHpsInstance({ n, m: 5 * n, q: 64, seed: 321 + n });
    const p = hpsComputationalBasisProbabilities(instance);
    assert.equal(p.length, 2 ** n);
    for (const value of p) close(value, 1 / (2 ** n), 0);
  });
}

test("fidelity is symmetric for unrelated HPS states", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const a = generateHpsInstance({ n: 6, m: 17, q: 32, seed });
    const b = generateHpsInstance({ n: 6, m: 19, q: 32, seed: seed + 1000 });
    close(hpsFidelity(a, b), hpsFidelity(b, a), 1e-12);
  }
});

test("fidelity rejects mismatched Hilbert-space dimensions", () => {
  assert.throws(() => hpsFidelity(generateHpsInstance({ n: 3 }), generateHpsInstance({ n: 4 })), RangeError);
});

test("phase evaluation rejects out-of-range and non-integer basis indices", () => {
  const instance = generateHpsInstance({ n: 4, m: 5, q: 8 });
  for (const value of [-1, 16, 1.2, NaN, Infinity]) assert.throws(() => hpsPhaseForBasis(instance, value));
});

test("phase evaluation is finite for maximum supported phase-grid values", () => {
  const instance = { n: 8, m: 50, q: 1_000_000, architecture: new Uint32Array(50).fill(255), angleIndices: new Uint32Array(50).fill(999_999) };
  for (let x = 0; x < 256; x++) assert.ok(Number.isFinite(hpsPhaseForBasis(instance, x)));
});

test("sampler assigns zero-probability leading bins no shots when RNG returns zero", () => {
  const p = new Float64Array([0, 0, 1]);
  const counts = sampleHpsXMeasurements(p, 10, () => 0);
  assert.deepEqual([...counts], [0, 0, 10]);
});

test("sampler assigns a draw just below one to the final supported bin", () => {
  const p = new Float64Array([0.25, 0.75, 0]);
  const counts = sampleHpsXMeasurements(p, 1, () => 1 - Number.EPSILON);
  assert.deepEqual([...counts], [0, 1, 0]);
});

test("sampler rejects random sources outside [0,1)", () => {
  const p = new Float64Array([0.5, 0.5]);
  for (const invalid of [-0.1, 1, NaN, Infinity, -Infinity]) {
    assert.throws(() => sampleHpsXMeasurements(p, 1, () => invalid), RangeError);
  }
});

test("sampler rejects invalid probability vectors", () => {
  for (const p of [new Float64Array([0, 0]), new Float64Array([0.2, 0.2]), new Float64Array([-0.1, 1.1]), new Float64Array([NaN, 1])]) {
    assert.throws(() => sampleHpsXMeasurements(p, 1, () => 0.5));
  }
  assert.throws(() => sampleHpsXMeasurements([0.5, 0.5], 1));
  assert.throws(() => sampleHpsXMeasurements(new Float64Array([1]), 1));
});

test("sampler rejects invalid shot counts", () => {
  const p = new Float64Array([0.5, 0.5]);
  for (const shots of [0, -1, 1.5, NaN, Infinity]) assert.throws(() => sampleHpsXMeasurements(p, shots));
});

test("seeded sampler frequencies match a known two-outcome distribution", () => {
  const p = new Float64Array([0.2, 0.8]);
  const counts = sampleHpsXMeasurements(p, 100_000, mulberry32(881));
  close(counts[0] / 100_000, 0.2, 0.006);
  close(counts[1] / 100_000, 0.8, 0.006);
});

test("seeded sampler never emits impossible outcomes", () => {
  const p = new Float64Array([1, 0, 0, 0]);
  const counts = sampleHpsXMeasurements(p, 5000, mulberry32(12));
  assert.deepEqual([...counts], [5000, 0, 0, 0]);
});

test("design-bound threshold is inclusive at minimum m", () => {
  const base = hpsDesignBound({ n: 12, t: 3, epsilon: 0.001, q: 7 });
  const exact = hpsDesignBound({ n: 12, t: 3, epsilon: 0.001, q: 7, m: base.minimumM });
  const below = hpsDesignBound({ n: 12, t: 3, epsilon: 0.001, q: 7, m: base.minimumM - 1 });
  assert.equal(exact.termCountCondition, true);
  assert.equal(below.termCountCondition, false);
});

test("design-bound phase grid threshold is strict q > 2t", () => {
  assert.equal(hpsDesignBound({ n: 5, m: 1000, t: 4, epsilon: 0.01, q: 8 }).angleDiscretizationCondition, false);
  assert.equal(hpsDesignBound({ n: 5, m: 1000, t: 4, epsilon: 0.01, q: 9 }).angleDiscretizationCondition, true);
});

test("design-bound rejects invalid epsilon, n, t and q", () => {
  const valid = { n: 4, m: 100, t: 2, epsilon: 0.01, q: 8 };
  for (const epsilon of [0, 1, -0.1, NaN, Infinity]) assert.throws(() => hpsDesignBound({ ...valid, epsilon }));
  for (const n of [0, -1, 1.5, NaN]) assert.throws(() => hpsDesignBound({ ...valid, n }));
  for (const t of [0, -1, 1.5, NaN]) assert.throws(() => hpsDesignBound({ ...valid, t }));
  for (const q of [0, -1, 1.5, NaN]) assert.throws(() => hpsDesignBound({ ...valid, q }));
});

test("instance validation rejects wrong typed arrays and inconsistent lengths", () => {
  const base = generateHpsInstance({ n: 4, m: 3, q: 8 });
  assert.throws(() => validateHpsInstance({ ...base, architecture: [1, 2, 3] }), TypeError);
  assert.throws(() => validateHpsInstance({ ...base, angleIndices: new Uint32Array([1]) }), TypeError);
  assert.throws(() => validateHpsInstance({ ...base, architecture: new Uint32Array([1, 2, 3, 4]) }), TypeError);
});

test("instance validation rejects angles equal to q and rows outside n bits", () => {
  assert.throws(() => validateHpsInstance({ n: 3, m: 1, q: 8, architecture: new Uint32Array([1]), angleIndices: new Uint32Array([8]) }), RangeError);
  assert.throws(() => validateHpsInstance({ n: 3, m: 1, q: 8, architecture: new Uint32Array([8]), angleIndices: new Uint32Array([1]) }), RangeError);
});

test("generator handles zero-term instances", () => {
  const instance = generateHpsInstance({ n: 10, m: 0, q: 8, seed: 99 });
  assert.equal(instance.architecture.length, 0);
  assert.equal(instance.angleIndices.length, 0);
  close(hpsFidelity(instance, instance), 1);
});

test("generator rejects out-of-range seeds and dimensions", () => {
  for (const seed of [-1, 1.5, 0x1_0000_0000, NaN]) assert.throws(() => generateHpsInstance({ seed }), RangeError);
  for (const n of [0, 17, 1.5, NaN]) assert.throws(() => generateHpsInstance({ n }), RangeError);
  for (const m of [-1, 4097, 1.5]) assert.throws(() => generateHpsInstance({ m }), RangeError);
  for (const q of [0, 1_000_001, 1.5]) assert.throws(() => generateHpsInstance({ q }), RangeError);
});

test("angle-index addition modulo q preserves exact phase states", () => {
  for (let q = 2; q <= 32; q++) {
    const a = { n: 4, m: 2, q, architecture: new Uint32Array([5, 5]), angleIndices: new Uint32Array([q - 1, 1]) };
    const b = { n: 4, m: 0, q, architecture: new Uint32Array(), angleIndices: new Uint32Array() };
    close(hpsFidelity(a, b), 1, 1e-10);
  }
});

test("canonical key is stable across arbitrary row orderings", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const a = generateHpsInstance({ n: 7, m: 60, q: 32, seed });
    const order = Array.from({ length: a.m }, (_, i) => (i * 17) % a.m);
    const b = permuteRows(a, order);
    assert.equal(hpsProjectiveKey(a), hpsProjectiveKey(b));
  }
});

test("different q grids are not declared projectively equivalent by canonical keys", () => {
  const a = generateHpsInstance({ n: 4, m: 5, q: 8, seed: 1 });
  const b = { ...a, q: 16 };
  assert.equal(hpsProjectivelyEquivalent(a, b), false);
});
