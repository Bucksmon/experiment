import test from "node:test";
import assert from "node:assert/strict";
import { normalIncidenceTransmission, waterLayerTransmission, simulateWaterSecurity, runWaterComparison } from "../src/water-security.js";

test("air-water interface transmits about 98 percent at normal incidence", () => {
  const result = normalIncidenceTransmission(1.0003, 1.333);
  assert.ok(result.transmission > 0.97 && result.transmission < 0.99);
});

test("clear-water attenuation over a 2 mm jacket is negligible", () => {
  const result = waterLayerTransmission({ thicknessMm: 2, absorptionM1: 0.05, scatteringM1: 0.1 });
  assert.ok(result.ballistic > 0.999);
  assert.ok(result.externalCollection > 0.95);
});

test("increasing water thickness or turbidity cannot increase ballistic transmission", () => {
  const thin = waterLayerTransmission({ thicknessMm: 1, absorptionM1: 0.1, scatteringM1: 1 });
  const thick = waterLayerTransmission({ thicknessMm: 10, absorptionM1: 0.1, scatteringM1: 1 });
  const turbid = waterLayerTransmission({ thicknessMm: 10, absorptionM1: 0.1, scatteringM1: 100 });
  assert.ok(thick.ballistic < thin.ballistic);
  assert.ok(turbid.ballistic < thick.ballistic);
});

test("air-core jacket does not attenuate the axial legitimate beam", () => {
  const clear = simulateWaterSecurity({ design: "jacket", thicknessMm: 1, scatteringM1: 0.1, bits: 2000 });
  const turbid = simulateWaterSecurity({ design: "jacket", thicknessMm: 10, scatteringM1: 100, bits: 2000 });
  assert.equal(clear.bobPowerFraction, 1);
  assert.equal(turbid.bobPowerFraction, 1);
});

test("water jacket only protects the side-leakage path; exposed ends bypass it", () => {
  const noEndAccess = simulateWaterSecurity({
    design: "jacket", thicknessMm: 10, scatteringM1: 100,
    sideLeakageFraction: 0.1, endAccessFraction: 0, bits: 3000
  });
  const openEnds = simulateWaterSecurity({
    design: "jacket", thicknessMm: 10, scatteringM1: 100,
    sideLeakageFraction: 0.1, endAccessFraction: 0.2, bits: 3000
  });
  assert.ok(openEnds.evePowerFraction > noEndAccess.evePowerFraction);
});

test("same seeded experiment is reproducible and all powers and BERs are bounded", () => {
  const a = simulateWaterSecurity({ design: "jacket", seed: 7, bits: 1000 });
  const b = simulateWaterSecurity({ design: "jacket", seed: 7, bits: 1000 });
  assert.deepEqual(a, b);
  for (const key of ["bobPowerFraction", "evePowerFraction", "bobBer", "eveBer"]) {
    assert.ok(a[key] >= 0 && a[key] <= 1);
  }
});

test("comparison returns all three geometries", () => {
  const result = runWaterComparison({ bits: 1000 });
  assert.deepEqual(result.map(x => x.design), ["baseline", "jacket", "watercore"]);
});
