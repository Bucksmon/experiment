import test from "node:test";
import assert from "node:assert/strict";
import { mulberry32, prepareState, sampleMeasurements } from "../src/quantum.js";
import { analyzeMeasurementFamily, recoverByCoordinateDescent, runAttackTrials } from "../src/analysis.js";

test("family analysis enumerates every label and reports a finite distance", () => {
  const result = analyzeMeasurementFamily({ qubits: 3, baseAngle: .61, bitAngle: .83, phase: .37 });
  assert.equal(result.labelsAnalyzed, 8);
  assert.ok(Number.isFinite(result.minimumL1Distance));
  assert.ok(result.minimumL1Distance >= 0);
  assert.equal(result.collisionTolerance, 1e-10);
});

test("family analysis enforces its exhaustive-enumeration bound", () => {
  assert.throws(() => analyzeMeasurementFamily({ qubits: 9 }), RangeError);
});

test("coordinate descent returns a valid candidate and reproducible work count", () => {
  const spec = { qubits: 4, baseAngle: .61, bitAngle: .83, phase: .37 };
  const counts = sampleMeasurements(prepareState("1011", spec), 5000, mulberry32(11));
  const a = recoverByCoordinateDescent(counts, spec, { restarts: 5, random: mulberry32(22) });
  const b = recoverByCoordinateDescent(counts, spec, { restarts: 5, random: mulberry32(22) });
  assert.match(a.best.secret, /^[01]{4}$/);
  assert.equal(a.evaluations, b.evaluations);
  assert.equal(a.best.secret, b.best.secret);
  assert.ok(a.evaluations > 0);
});

test("attack trials are reproducible and report bounded success rates", () => {
  const options = { qubits: 3, shots: 500, trials: 4, seed: 77, restarts: 3 };
  const a = runAttackTrials(options);
  const b = runAttackTrials(options);
  assert.equal(a.localAttackSuccesses, b.localAttackSuccesses);
  assert.equal(a.averageCandidateEvaluations, b.averageCandidateEvaluations);
  assert.ok(a.localAttackSuccessRate >= 0 && a.localAttackSuccessRate <= 1);
  assert.equal(a.records.length, 4);
});

test("coordinate descent validates attack parameters", () => {
  const spec = { qubits: 2 };
  const counts = sampleMeasurements(prepareState("01", spec), 100, mulberry32(3));
  assert.throws(() => recoverByCoordinateDescent(counts, spec, { restarts: 0 }), RangeError);
});
