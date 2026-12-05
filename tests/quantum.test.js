import test from "node:test";
import assert from "node:assert/strict";
import { mulberry32, prepareState, sampleMeasurements, scoreCandidate, recoverByExhaustiveSearch, validateSecret } from "../src/quantum.js";

test("prepared state probabilities are normalized and non-negative", () => {
  const probabilities = prepareState("010101", { qubits: 6 });
  assert.equal(probabilities.length, 64);
  assert.ok(probabilities.every((p) => Number.isFinite(p) && p >= 0));
  assert.ok(Math.abs([...probabilities].reduce((a,b) => a+b, 0) - 1) < 1e-12);
});

test("state preparation is deterministic for a fixed secret and public specification", () => {
  const spec = { qubits: 5, baseAngle: .61, bitAngle: .83, phase: .37 };
  assert.deepEqual(prepareState("10110", spec), prepareState("10110", spec));
  assert.notDeepEqual(prepareState("10110", spec), prepareState("00110", spec));
});

test("measurement sampling is reproducible and conserves shot count", () => {
  const probabilities = prepareState("1101", { qubits: 4 });
  const a = sampleMeasurements(probabilities, 1000, mulberry32(7), .02);
  const b = sampleMeasurements(probabilities, 1000, mulberry32(7), .02);
  assert.deepEqual(a, b);
  assert.equal([...a].reduce((x,y) => x+y, 0), 1000);
});

test("likelihood scoring is finite for valid count arrays", () => {
  const probabilities = prepareState("101", { qubits: 3 });
  const counts = sampleMeasurements(probabilities, 500, mulberry32(9));
  const score = scoreCandidate(probabilities, counts);
  assert.equal(score.shots, 500);
  assert.ok(Number.isFinite(score.logLikelihood));
});

test("bounded exhaustive search recovers a noiseless small instance", () => {
  const spec = { qubits: 4, baseAngle: .61, bitAngle: .83, phase: .37 };
  const secret = "1011";
  const counts = sampleMeasurements(prepareState(secret, spec), 30000, mulberry32(123));
  const result = recoverByExhaustiveSearch(counts, spec);
  assert.equal(result.searchComplete, true);
  assert.equal(result.best.secret, secret);
  assert.equal(result.candidatesTested, 16);
});

test("search limit is explicit and reports incomplete search", () => {
  const spec = { qubits: 5 };
  const counts = sampleMeasurements(prepareState("10101", spec), 100, mulberry32(4));
  const result = recoverByExhaustiveSearch(counts, spec, 8);
  assert.equal(result.candidatesTested, 8);
  assert.equal(result.searchComplete, false);
});

test("invalid secrets and measurement parameters are rejected", () => {
  assert.throws(() => validateSecret("10x", 3), TypeError);
  assert.throws(() => prepareState("10", { qubits: 17 }), RangeError);
  assert.throws(() => sampleMeasurements([1], 0), RangeError);
});
