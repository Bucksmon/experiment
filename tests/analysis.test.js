import test from "node:test";
import assert from "node:assert/strict";
import { mulberry32, prepareState, sampleMeasurements, scoreCandidateStructured } from "../src/quantum.js";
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

test("structured transfer-matrix scorer matches full state-vector probabilities", () => {
  for (const qubits of [2, 3, 4, 5, 6]) {
    const secret = "101101".slice(0, qubits);
    const spec = { qubits, baseAngle: .61, bitAngle: .83, phase: .37 };
    const probabilities = prepareState(secret, spec);
    const counts = new Uint32Array(2 ** qubits);
    for (let outcome = 0; outcome < counts.length; outcome++) counts[outcome] = outcome % 3 === 0 ? outcome + 1 : 0;
    const structured = scoreCandidateStructured(secret, counts, spec);
    let direct = 0, shots = 0;
    for (let i = 0; i < counts.length; i++) {
      if (counts[i]) direct += counts[i] * Math.log(Math.max(probabilities[i], 1e-15));
      shots += counts[i];
    }
    assert.ok(Math.abs(structured.logLikelihood - direct) < 1e-8, `qubits=${qubits}`);
    assert.equal(structured.shots, shots);
  }
});
