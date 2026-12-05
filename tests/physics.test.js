import test from "node:test";
import assert from "node:assert/strict";
import { OPTICS, criticalAngleDeg, fresnelUnpolarized, snell, gaussianApertureCapture, mulberry32, simulateSample } from "../src/physics.js";

test("water-to-air critical angle is about 48.7 degrees", () => {
  const angle = criticalAngleDeg(OPTICS.nWater, OPTICS.nAir);
  assert.ok(angle > 48 && angle < 50);
});
test("air-water normal reflectance is about two percent", () => {
  const r = fresnelUnpolarized(OPTICS.nAir, OPTICS.nWater, 0).reflectance;
  assert.ok(r > 0.019 && r < 0.022);
});
test("total internal reflection only occurs from higher to lower index", () => {
  assert.equal(snell(OPTICS.nWater, OPTICS.nAir, 60).totalInternalReflection, true);
  assert.equal(snell(OPTICS.nAir, OPTICS.nWater, 60).totalInternalReflection, false);
});
test("Gaussian capture decreases with offset and increases with aperture", () => {
  const near = gaussianApertureCapture(.01, .02, .01);
  const far = gaussianApertureCapture(.05, .02, .01);
  const wide = gaussianApertureCapture(.01, .02, .02);
  assert.ok(near > far);
  assert.ok(wide > near);
});
test("seeded runs are reproducible and bounded", () => {
  const config = { design:"baseline",attack:"passive",distanceM:20,turbulence:.2,waterThicknessMm:2,wavelengthNm:532,eveOffsetM:12,eveApertureMm:25,sensitivity:.65,attackPower:.22,internalIncidenceDeg:58 };
  const a = simulateSample(config, mulberry32(123));
  const b = simulateSample(config, mulberry32(123));
  assert.deepEqual(a,b);
  assert.ok(a.receivedPower >= 0 && a.receivedPower <= 1.2);
  assert.ok(a.ber >= 0 && a.ber <= .5);
});

import { runKeyLab } from "../src/keylab.js";
test("key lab returns bounded, reproducible-model diagnostics and crypto round trips", async () => {
  const result = await runKeyLab({ samples: 256, eveDistanceCm: 40, noise: .18, seed: 42 });
  assert.equal(result.samples, 256);
  assert.ok(result.qber >= 0 && result.qber <= 1);
  assert.ok(result.estimatedRemainingBits >= 0 && result.estimatedRemainingBits <= 256);
  assert.equal(result.transcriptAuthenticated, true);
  assert.equal(result.aesGcmRoundTrip, true);
  assert.equal(result.derivedKeyFingerprint.length, 24);
});
