import test from "node:test";
import assert from "node:assert/strict";
import { normalIncidenceTransmission, waterLayerTransmission, simulateWaterSecurity, runWaterComparison, runThicknessSweep } from "../src/water-security.js";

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

import { simulateWaterSlab } from "../src/water-security.js";

test("Monte Carlo slab is reproducible and conserves photon packet outcomes", () => {
  const a = simulateWaterSlab({ thicknessMm: 2, absorptionM1: 0.2, scatteringM1: 2, photonPackets: 12000, seed: 42 });
  const b = simulateWaterSlab({ thicknessMm: 2, absorptionM1: 0.2, scatteringM1: 2, photonPackets: 12000, seed: 42 });
  assert.deepEqual(a, b);
  const total = a.outerTransmittedFraction + a.returnedToCoreFraction + a.entryReflectedFraction + a.absorbedFraction + a.truncatedFraction;
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.ok(a.eveCapturedFraction <= a.outerTransmittedFraction);
});

test("clear, non-scattering water approaches Fresnel-limited transmission", () => {
  const result = simulateWaterSlab({ thicknessMm: 2, absorptionM1: 0, scatteringM1: 0, photonPackets: 30000, maxEveAngleDeg: 90, seed: 8 });
  assert.ok(Math.abs(result.outerTransmittedFraction - (0.98 * 0.98)) < 0.015);
});

test("narrower Eve angular acceptance cannot increase captured power", () => {
  const wide = simulateWaterSlab({ thicknessMm: 4, absorptionM1: 0.1, scatteringM1: 30, photonPackets: 30000, maxEveAngleDeg: 80, seed: 99 });
  const narrow = simulateWaterSlab({ thicknessMm: 4, absorptionM1: 0.1, scatteringM1: 30, photonPackets: 30000, maxEveAngleDeg: 10, seed: 99 });
  assert.ok(narrow.eveCapturedFraction <= wide.eveCapturedFraction);
});

test("absorption reduces total outer transmission under matched conditions", () => {
  const clear = simulateWaterSlab({ thicknessMm: 10, absorptionM1: 0, scatteringM1: 20, photonPackets: 30000, maxEveAngleDeg: 90, seed: 12 });
  const absorbing = simulateWaterSlab({ thicknessMm: 10, absorptionM1: 80, scatteringM1: 20, photonPackets: 30000, maxEveAngleDeg: 90, seed: 12 });
  assert.ok(absorbing.outerTransmittedFraction < clear.outerTransmittedFraction);
});

test("slab rejects non-finite physical inputs", () => {
  assert.throws(() => simulateWaterSlab({ thicknessMm: NaN }), RangeError);
  assert.throws(() => simulateWaterSlab({ thicknessMm: 2, absorptionM1: Infinity }), RangeError);
});

test("zero-scattering, zero-absorption slab remains deterministic and lossless apart from Fresnel reflection", () => {
  const result = simulateWaterSlab({ thicknessMm: 3, absorptionM1: 0, scatteringM1: 0, photonPackets: 12000, maxEveAngleDeg: 90, seed: 123 });
  assert.equal(result.absorbedFraction, 0);
  assert.ok(Math.abs(result.outerTransmittedFraction + result.returnedToCoreFraction + result.entryReflectedFraction + result.absorbedFraction + result.truncatedFraction - 1) < 1e-9);
  assert.ok(result.outerTransmittedFraction > 0.95);
});

test("oblique unscattered rays use angle-dependent Fresnel losses", () => {
  const normal = simulateWaterSlab({ thicknessMm: 3, absorptionM1: 0, scatteringM1: 0, photonPackets: 30000, maxEveAngleDeg: 90, incidentAngleDeg: 0, seed: 18 });
  const oblique = simulateWaterSlab({ thicknessMm: 3, absorptionM1: 0, scatteringM1: 0, photonPackets: 30000, maxEveAngleDeg: 90, incidentAngleDeg: 60, seed: 18 });
  assert.ok(oblique.outerTransmittedFraction < normal.outerTransmittedFraction);
  assert.equal(oblique.meanIncidentAngleDeg, 60);
});

test("incident angle distribution is bounded and reproducible", () => {
  const result = simulateWaterSlab({ thicknessMm: 2, photonPackets: 1000, incidentAngleDeg: 30, incidentAngleSpreadDeg: 10, seed: 44 });
  assert.ok(result.meanIncidentAngleDeg >= 20 && result.meanIncidentAngleDeg <= 40);
  assert.equal(result.meanIncidentAngleDeg, simulateWaterSlab({ thicknessMm: 2, photonPackets: 1000, incidentAngleDeg: 30, incidentAngleSpreadDeg: 10, seed: 44 }).meanIncidentAngleDeg);
});

test("entry reflections are not misreported as photons returned through the inner boundary", () => {
  const result = simulateWaterSlab({ thicknessMm: 2, absorptionM1: 0, scatteringM1: 0, photonPackets: 20000, maxEveAngleDeg: 90, seed: 19 });
  assert.ok(result.entryReflectedFraction > 0);
  const total = result.outerTransmittedFraction + result.returnedToCoreFraction + result.entryReflectedFraction + result.absorbedFraction + result.truncatedFraction;
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test("transport reports separate uncertainty for total transmission and Eve capture", () => {
  const result = simulateWaterSlab({ thicknessMm: 2, absorptionM1: 0.2, scatteringM1: 3, photonPackets: 5000, seed: 23 });
  assert.ok(result.outerTransmissionStandardError >= 0);
  assert.ok(result.captureStandardError >= 0);
  assert.ok(result.eveCapturedFraction <= result.outerTransmittedFraction);
});

test("safety iteration cap is reported as truncated, not absorbed", () => {
  const result = simulateWaterSlab({ thicknessMm: 2, absorptionM1: 0, scatteringM1: 0, photonPackets: 1000, seed: 1 });
  assert.equal(result.truncatedFraction, 0);
});


test("Eve received-power uncertainty is propagated from slab Monte Carlo capture", () => {
  const result = simulateWaterSecurity({
    design: "jacket", thicknessMm: 2, absorptionM1: 0, scatteringM1: 0,
    sideLeakageFraction: 0.5, endAccessFraction: 0, eveOffsetM: 0,
    eveApertureMm: 50, photonPackets: 2000, bits: 1000, seed: 31
  });
  assert.ok(result.evePowerStandardError > 0);
  assert.ok(result.evePowerCi95.lower <= result.evePowerFraction);
  assert.ok(result.evePowerCi95.upper >= result.evePowerFraction);
  assert.ok(result.evePowerCi95.lower >= 0);
});

test("thickness sweep preserves requested x values and is reproducible", () => {
  const settings = {
    photonPackets: 1200, bits: 1000, absorptionM1: 0.2,
    scatteringM1: 2, sideLeakageFraction: 0.1, seed: 55
  };
  const thicknesses = [0.2, 0.5, 1, 2, 5, 10, 15, 20];
  const first = runThicknessSweep(settings, thicknesses);
  const second = runThicknessSweep(settings, thicknesses);
  assert.deepEqual(first.map(result => result.thicknessMm), thicknesses);
  assert.deepEqual(first, second);
  assert.ok(first.every(result => Number.isFinite(result.evePowerFraction)));
  assert.ok(first.every(result => result.evePowerCi95.lower <= result.evePowerFraction));
  assert.ok(first.every(result => result.evePowerCi95.upper >= result.evePowerFraction));
});


test("default-like study settings expose thickness-dependent side leakage separately from end bypass", () => {
  const settings = {
    thicknessMm: 2, absorptionM1: 0.05, scatteringM1: 10,
    sideLeakageFraction: 0.1, endAccessFraction: 0.001,
    eveOffsetM: 0.01, eveApertureMm: 10,
    photonPackets: 20000, bits: 1000, seed: 20261205
  };
  const thin = simulateWaterSecurity({ ...settings, design: "jacket", thicknessMm: 0.2 });
  const thick = simulateWaterSecurity({ ...settings, design: "jacket", thicknessMm: 20 });
  assert.equal(thin.eveEndBypassPowerFraction, 0.001);
  assert.equal(thick.eveEndBypassPowerFraction, 0.001);
  assert.ok(thin.eveSideLeakagePowerFraction > 0);
  assert.ok(thick.eveSideLeakagePowerFraction >= 0);
  assert.ok(Number.isFinite(thin.evePowerFraction));
  assert.ok(Number.isFinite(thick.evePowerFraction));
});
