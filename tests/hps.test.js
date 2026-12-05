import test from "node:test";
import assert from "node:assert/strict";
import {
  generateHpsInstance, validateHpsInstance, hpsPhaseForBasis, hpsStateVector,
  hpsFidelity, hpsXBasisProbabilities, sampleHpsXMeasurements,
  hpsDesignBound, hpsGateEstimate, canonicalizeHpsInstance, hpsProjectiveKey, hpsProjectivelyEquivalent, hpsComputationalBasisProbabilities
} from "../src/hps.js";
import { mulberry32 } from "../src/quantum.js";

test("HPS generator is deterministic for a fixed seed", () => {
  const a = generateHpsInstance({ n: 7, m: 15, q: 16, seed: 44 });
  const b = generateHpsInstance({ n: 7, m: 15, q: 16, seed: 44 });
  assert.deepEqual(a.architecture, b.architecture);
  assert.deepEqual(a.angleIndices, b.angleIndices);
});

test("HPS amplitudes have equal magnitude and unit total norm", () => {
  const state = hpsStateVector(generateHpsInstance({ n: 5, m: 11, q: 8, seed: 9 }));
  let norm = 0;
  const expectedMagnitude = 1 / Math.sqrt(32);
  for (let i = 0; i < state.re.length; i++) {
    norm += state.re[i] ** 2 + state.im[i] ** 2;
    assert.ok(Math.abs(Math.hypot(state.re[i], state.im[i]) - expectedMagnitude) < 1e-12);
  }
  assert.ok(Math.abs(norm - 1) < 1e-12);
});

test("zero architecture rows contribute only a global phase", () => {
  const base = { n: 4, m: 0, q: 8, architecture: new Uint32Array(), angleIndices: new Uint32Array() };
  const globalPhase = { n: 4, m: 1, q: 8, architecture: new Uint32Array([0]), angleIndices: new Uint32Array([3]) };
  assert.ok(Math.abs(hpsFidelity(base, globalPhase) - 1) < 1e-12);
});

test("identical HPS instances have unit fidelity and different instances remain bounded", () => {
  const a = generateHpsInstance({ n: 5, m: 8, q: 16, seed: 12 });
  const b = generateHpsInstance({ n: 5, m: 8, q: 16, seed: 13 });
  assert.ok(Math.abs(hpsFidelity(a, a) - 1) < 1e-12);
  const fidelity = hpsFidelity(a, b);
  assert.ok(fidelity >= 0 && fidelity <= 1);
});

test("X-basis probabilities normalize and the empty Hamiltonian yields |+>^n", () => {
  const empty = { n: 5, m: 0, q: 8, architecture: new Uint32Array(), angleIndices: new Uint32Array() };
  const probabilities = hpsXBasisProbabilities(empty);
  assert.ok(Math.abs(probabilities[0] - 1) < 1e-12);
  for (let i = 1; i < probabilities.length; i++) assert.ok(probabilities[i] < 1e-24);
  const random = hpsXBasisProbabilities(generateHpsInstance({ n: 6, m: 14, q: 16, seed: 8 }));
  assert.ok(Math.abs(random.reduce((a, b) => a + b, 0) - 1) < 1e-10);
});

test("X-basis sampling is deterministic and conserves shot count", () => {
  const p = hpsXBasisProbabilities(generateHpsInstance({ n: 4, m: 7, q: 8, seed: 2 }));
  const a = sampleHpsXMeasurements(p, 4000, mulberry32(123));
  const b = sampleHpsXMeasurements(p, 4000, mulberry32(123));
  assert.deepEqual(a, b);
  assert.equal(a.reduce((x, y) => x + y, 0), 4000);
});

test("HPS t-design bound enforces q > 2t and computes theorem parameter", () => {
  const result = hpsDesignBound({ n: 8, m: 400, t: 3, epsilon: 0.01, q: 8 });
  assert.equal(result.angleDiscretizationCondition, true);
  assert.equal(result.termCountCondition, true);
  assert.equal(result.sufficientParameters, true);
  assert.equal(result.minimumM, Math.ceil(2 * 3 * (2 * 8 * 3 + Math.log(100))));
  assert.equal(hpsDesignBound({ n: 8, m: 100, t: 3, epsilon: 0.01, q: 6 }).sufficientParameters, false);
});

test("HPS gate estimate accounts for parity network and identity terms", () => {
  const instance = { n: 4, m: 3, q: 8, architecture: new Uint32Array([0b0001, 0b0111, 0b1111]), angleIndices: new Uint32Array([1, 2, 3]) };
  const estimate = hpsGateEstimate(instance);
  assert.equal(estimate.hadamardGates, 4);
  assert.equal(estimate.singleQubitZRotations, 3);
  assert.equal(estimate.cnotGatesWithoutParityNetworkSharing, 10);
  assert.equal(estimate.identityTerms, 0);
});

test("HPS validation rejects malformed parameters and masks", () => {
  assert.throws(() => generateHpsInstance({ n: 17 }), RangeError);
  assert.throws(() => validateHpsInstance({ n: 3, m: 1, q: 8, architecture: new Uint32Array([8]), angleIndices: new Uint32Array([1]) }), RangeError);
});

test('computational-basis measurements are exactly uniform for every HPS instance', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const p = hpsComputationalBasisProbabilities(generateHpsInstance({ n: 5, m: 30, q: 16, seed }));
    assert.equal(p.length, 32);
    for (const value of p) assert.equal(value, 1 / 32);
  }
});

test('canonicalization merges duplicate Z strings and removes global phase terms', () => {
  const instance = { n: 3, m: 5, q: 8, architecture: new Uint32Array([0, 3, 3, 5, 3]), angleIndices: new Uint32Array([3, 2, 5, 4, 1]) };
  const c = canonicalizeHpsInstance(instance);
  assert.deepEqual([...c.architecture], [5]);
  assert.deepEqual([...c.angleIndices], [4]);
});

test('canonicalization detects exact cancellation modulo q', () => {
  const instance = { n: 3, m: 3, q: 8, architecture: new Uint32Array([3, 3, 5]), angleIndices: new Uint32Array([3, 5, 0]) };
  const c = canonicalizeHpsInstance(instance);
  assert.deepEqual([...c.architecture], []);
  assert.deepEqual([...c.angleIndices], []);
});

test('canonical forms are projectively equivalent', () => {
  const a = { n: 4, m: 3, q: 16, architecture: new Uint32Array([0, 5, 5]), angleIndices: new Uint32Array([7, 2, 9]) };
  const b = { n: 4, m: 1, q: 16, architecture: new Uint32Array([5]), angleIndices: new Uint32Array([11]) };
  assert.equal(hpsProjectivelyEquivalent(a, b), true);
  assert.equal(hpsProjectiveKey(a), hpsProjectiveKey(b));
  assert.ok(Math.abs(hpsFidelity(a, b) - 1) < 1e-12);
});

test('state-vector amplitudes match the direct HPS phase formula', () => {
  const instance = generateHpsInstance({ n: 5, m: 13, q: 16, seed: 987 });
  const state = hpsStateVector(instance);
  const scale = 1 / Math.sqrt(2 ** instance.n);
  for (let x = 0; x < 2 ** instance.n; x++) {
    let phase = 0;
    for (let row = 0; row < instance.m; row++) {
      let parity = 0;
      let bits = instance.architecture[row] & x;
      while (bits) { parity ^= bits & 1; bits >>>= 1; }
      const eigenvalue = parity ? -1 : 1;
      phase += (2 * Math.PI * instance.angleIndices[row] / instance.q) * eigenvalue;
    }
    assert.ok(Math.abs(state.re[x] - scale * Math.cos(phase)) < 1e-12);
    assert.ok(Math.abs(state.im[x] - scale * Math.sin(phase)) < 1e-12);
  }
});

test('projective canonicalization is idempotent', () => {
  const original = generateHpsInstance({ n: 6, m: 50, q: 32, seed: 5521 });
  const once = canonicalizeHpsInstance(original);
  const twice = canonicalizeHpsInstance(once);
  assert.deepEqual([...once.architecture], [...twice.architecture]);
  assert.deepEqual([...once.angleIndices], [...twice.angleIndices]);
});

test('HPS generator rejects invalid seeds', () => {
  assert.throws(() => generateHpsInstance({ seed: -1 }), RangeError);
  assert.throws(() => generateHpsInstance({ seed: 1.5 }), RangeError);
});
