import { gaussian, mulberry32 } from "./physics.js";

export const WATER_MODEL = Object.freeze({
  nAir: 1.0003,
  nWater: 1.333,
  defaultAbsorptionM1: 0.05,
  defaultScatteringM1: 0.1,
  defaultScatterCollection: 0.05
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function normalIncidenceTransmission(n1, n2) {
  const reflectance = ((n1 - n2) / (n1 + n2)) ** 2;
  return { reflectance, transmission: 1 - reflectance };
}

/**
 * One-dimensional radiative-transfer approximation for a water layer.
 * Ballistic photons follow Beer-Lambert attenuation. A small, explicit
 * fraction of scattered photons is allowed into Eve's receiver aperture.
 * This is not a Monte-Carlo radiative-transfer or Maxwell solver.
 */
export function waterLayerTransmission({
  thicknessMm,
  absorptionM1 = WATER_MODEL.defaultAbsorptionM1,
  scatteringM1 = WATER_MODEL.defaultScatteringM1,
  scatterCollection = WATER_MODEL.defaultScatterCollection
}) {
  if (![thicknessMm, absorptionM1, scatteringM1].every(Number.isFinite) || thicknessMm < 0 || absorptionM1 < 0 || scatteringM1 < 0) {
    throw new RangeError("Thickness and optical coefficients must be non-negative.");
  }
  if (scatterCollection < 0 || scatterCollection > 1) {
    throw new RangeError("Scatter collection must be between 0 and 1.");
  }
  const distanceM = thicknessMm / 1000;
  const extinction = absorptionM1 + scatteringM1;
  const ballistic = Math.exp(-extinction * distanceM);
  const removed = 1 - ballistic;
  const scatteredShare = extinction > 0 ? scatteringM1 / extinction : 0;
  const collectedScatter = removed * scatteredShare * scatterCollection;
  const interfaceResult = normalIncidenceTransmission(WATER_MODEL.nAir, WATER_MODEL.nWater);
  const interfacePair = interfaceResult.transmission ** 2;
  return {
    ballistic,
    removed,
    collectedScatter,
    interfaceTransmission: interfacePair,
    externalCollection: clamp((ballistic + collectedScatter) * interfacePair, 0, 1),
    extinctionM1: extinction
  };
}


function fresnelUnpolarized(n1, n2, cosIncident) {
  const ci = clamp(Math.abs(cosIncident), 0, 1);
  const sinT2 = (n1 / n2) ** 2 * (1 - ci * ci);
  if (sinT2 >= 1) return { reflectance: 1, cosTransmitted: 0, totalInternalReflection: true };
  const ct = Math.sqrt(1 - sinT2);
  const rs = ((n1 * ci - n2 * ct) / (n1 * ci + n2 * ct)) ** 2;
  const rp = ((n1 * ct - n2 * ci) / (n1 * ct + n2 * ci)) ** 2;
  return { reflectance: (rs + rp) / 2, cosTransmitted: ct, totalInternalReflection: false };
}

function sampleHenyeyGreenstein(random, g) {
  const u = random();
  if (Math.abs(g) < 1e-8) return 2 * u - 1;
  const q = (1 - g * g) / (1 - g + 2 * g * u);
  return clamp((1 + g * g - q * q) / (2 * g), -1, 1);
}

/**
 * Analog Monte Carlo transport through a planar water jacket.
 * Photon packets enter from air, undergo absorption or HG scattering,
 * and may Fresnel-reflect or refract at either boundary. The receiver
 * accepts only transmitted rays inside maxEveAngleDeg of the outward normal.
 * This is a 1-D slab transport model, not cylindrical full-wave optics.
 */
export function simulateWaterSlab({
  thicknessMm,
  absorptionM1 = WATER_MODEL.defaultAbsorptionM1,
  scatteringM1 = WATER_MODEL.defaultScatteringM1,
  anisotropyG = 0,
  photonPackets = 20000,
  maxEveAngleDeg = 35,
  incidentAngleDeg = 0,
  incidentAngleSpreadDeg = 0,
  seed = 20261205
}) {
  if (![thicknessMm, absorptionM1, scatteringM1, anisotropyG, maxEveAngleDeg, incidentAngleDeg, incidentAngleSpreadDeg].every(Number.isFinite) ||
      !(thicknessMm > 0) || absorptionM1 < 0 || scatteringM1 < 0 ||
      !Number.isInteger(photonPackets) || photonPackets < 100 ||
      anisotropyG < -0.95 || anisotropyG > 0.95 ||
      maxEveAngleDeg < 0 || maxEveAngleDeg > 90 ||
      incidentAngleDeg < 0 || incidentAngleDeg > 85 ||
      incidentAngleSpreadDeg < 0 || incidentAngleSpreadDeg > 20 ||
      incidentAngleDeg + incidentAngleSpreadDeg > 89) {
    throw new RangeError("Invalid slab transport parameters.");
  }
  const random = mulberry32(seed);
  const d = thicknessMm / 1000;
  const extinction = absorptionM1 + scatteringM1;
  const scatterProbability = extinction > 0 ? scatteringM1 / extinction : 0;
  const acceptedCosine = Math.cos(maxEveAngleDeg * Math.PI / 180);
  let escapedOuter = 0, captured = 0, returnedInner = 0, entryReflected = 0, absorbed = 0, truncated = 0;
  let scatteringEvents = 0, totalPathM = 0, incidentAngleTotal = 0;

  for (let p = 0; p < photonPackets; p++) {
    const minIncident = Math.max(0, incidentAngleDeg - incidentAngleSpreadDeg);
    const maxIncident = Math.min(89, incidentAngleDeg + incidentAngleSpreadDeg);
    const incident = minIncident + random() * (maxIncident - minIncident);
    incidentAngleTotal += incident;
    const entry = fresnelUnpolarized(WATER_MODEL.nAir, WATER_MODEL.nWater, Math.cos(incident * Math.PI / 180));
    if (random() < entry.reflectance) { entryReflected++; continue; }
    let x = 1e-12, mu = entry.cosTransmitted, alive = true, steps = 0;
    while (alive && steps++ < 10000) {
      if (extinction > 0) {
        const freePath = -Math.log(Math.max(random(), 1e-15)) / extinction;
        const boundaryDistance = Math.abs(mu) < 1e-12 ? Infinity : (mu > 0 ? (d - x) / mu : -x / mu);
        if (freePath < boundaryDistance) {
          x += mu * freePath;
          totalPathM += freePath;
          if (random() >= scatterProbability) {
            absorbed++; alive = false; continue;
          }
          scatteringEvents++;
          const cosTheta = sampleHenyeyGreenstein(random, anisotropyG);
          const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
          const phi = 2 * Math.PI * random();
          const transverse = Math.sqrt(Math.max(0, 1 - mu * mu));
          mu = clamp(mu * cosTheta + transverse * sinTheta * Math.cos(phi), -1, 1);
        } else {
          const travelled = Math.max(0, boundaryDistance);
          totalPathM += travelled;
          x += mu * travelled;
        }
      } else {
        const boundaryDistance = Math.abs(mu) < 1e-12 ? Infinity : (mu > 0 ? (d - x) / mu : -x / mu);
        totalPathM += boundaryDistance;
        x += mu * boundaryDistance;
      }

      if (x >= d - 1e-12) {
        const boundary = fresnelUnpolarized(WATER_MODEL.nWater, WATER_MODEL.nAir, mu);
        if (random() < boundary.reflectance) {
          mu = -Math.abs(mu);
          x = d - 1e-12;
        } else {
          escapedOuter++;
          const angleCosine = boundary.cosTransmitted;
          if (angleCosine >= acceptedCosine) captured++;
          alive = false;
        }
      } else if (x <= 1e-12) {
        const boundary = fresnelUnpolarized(WATER_MODEL.nWater, WATER_MODEL.nAir, mu);
        if (random() < boundary.reflectance) {
          mu = Math.abs(mu);
          x = 1e-12;
        } else {
          returnedInner++;
          alive = false;
        }
      }
    }
    if (alive) truncated++;
  }

  const outerFraction = escapedOuter / photonPackets;
  const capturedFraction = captured / photonPackets;
  const outerStandardError = Math.sqrt(outerFraction * (1 - outerFraction) / photonPackets);
  const captureStandardError = Math.sqrt(capturedFraction * (1 - capturedFraction) / photonPackets);
  return {
    photonPackets, outerTransmittedFraction: outerFraction,
    eveCapturedFraction: capturedFraction,
    returnedToCoreFraction: returnedInner / photonPackets,
    entryReflectedFraction: entryReflected / photonPackets,
    absorbedFraction: absorbed / photonPackets,
    truncatedFraction: truncated / photonPackets,
    outerTransmissionStandardError: outerStandardError,
    captureStandardError,
    meanPathM: totalPathM / photonPackets,
    meanScatterEvents: scatteringEvents / photonPackets,
    entryTransmission: 1 - entryReflected / photonPackets,
    meanIncidentAngleDeg: incidentAngleTotal / photonPackets,
    incidentAngleDeg, incidentAngleSpreadDeg,
    anisotropyG
  };
}

function captureGeometry(offsetM, apertureMm, beamRadiusM) {
  const apertureRadius = Math.max(0, apertureMm / 2000);
  const w = Math.max(beamRadiusM, 1e-9);
  const intensity = Math.exp(-2 * (offsetM / w) ** 2);
  const aperture = 1 - Math.exp(-2 * (apertureRadius / w) ** 2);
  return clamp(intensity * aperture, 0, 1);
}

function estimateBer(powerFraction, noiseStd, samples, seed) {
  const random = mulberry32(seed);
  const amplitude = Math.sqrt(Math.max(0, powerFraction));
  const threshold = amplitude / 2;
  let errors = 0;
  for (let i = 0; i < samples; i++) {
    const bit = random() >= 0.5 ? 1 : 0;
    const received = (bit ? amplitude : 0) + gaussian(random) * noiseStd;
    if ((received >= threshold ? 1 : 0) !== bit) errors++;
  }
  return errors / samples;
}

export function simulateWaterSecurity(input = {}) {
  const c = {
    design: input.design ?? "jacket",
    thicknessMm: input.thicknessMm ?? 2,
    linkDistanceM: input.linkDistanceM ?? 10,
    absorptionM1: input.absorptionM1 ?? WATER_MODEL.defaultAbsorptionM1,
    scatteringM1: input.scatteringM1 ?? WATER_MODEL.defaultScatteringM1,
    scatterCollection: input.scatterCollection ?? WATER_MODEL.defaultScatterCollection,
    anisotropyG: input.anisotropyG ?? 0,
    photonPackets: input.photonPackets ?? 20000,
    maxEveAngleDeg: input.maxEveAngleDeg ?? 35,
    incidentAngleDeg: input.incidentAngleDeg ?? 0,
    incidentAngleSpreadDeg: input.incidentAngleSpreadDeg ?? 0,
    sideLeakageFraction: input.sideLeakageFraction ?? 0.02,
    endAccessFraction: input.endAccessFraction ?? 0.01,
    eveOffsetM: input.eveOffsetM ?? 0.04,
    eveApertureMm: input.eveApertureMm ?? 10,
    noiseStd: input.noiseStd ?? 0.06,
    bits: input.bits ?? 12000,
    seed: input.seed ?? 20261205
  };
  if (!["baseline", "jacket", "watercore"].includes(c.design)) {
    throw new RangeError("Unknown optical design.");
  }
  if (c.sideLeakageFraction < 0 || c.sideLeakageFraction > 1 ||
      c.endAccessFraction < 0 || c.endAccessFraction > 1 ||
      c.noiseStd <= 0 || c.bits < 100) {
    throw new RangeError("Leakage fractions must be 0–1, noise positive, and bits at least 100.");
  }

  const water = waterLayerTransmission({
    thicknessMm: c.thicknessMm,
    absorptionM1: c.absorptionM1,
    scatteringM1: c.scatteringM1,
    scatterCollection: c.scatterCollection
  });
  const transport = simulateWaterSlab({
    thicknessMm: c.thicknessMm, absorptionM1: c.absorptionM1,
    scatteringM1: c.scatteringM1, anisotropyG: c.anisotropyG,
    photonPackets: c.photonPackets, maxEveAngleDeg: c.maxEveAngleDeg,
    incidentAngleDeg: c.incidentAngleDeg, incidentAngleSpreadDeg: c.incidentAngleSpreadDeg,
    seed: c.seed
  });
  const beamRadiusM = 0.012 + c.linkDistanceM * 0.00035;
  const geometricCapture = captureGeometry(c.eveOffsetM, c.eveApertureMm, beamRadiusM);

  // Relative powers are normalized to launched optical power. In an air-core
  // jacket the useful axial beam remains in air; only the explicitly modelled
  // side-leakage path crosses the water. Open-end access bypasses the jacket.
  let bobPowerFraction = 1;
  let evePowerFraction;
  let eveSideLeakagePowerFraction = 0;
  let eveEndBypassPowerFraction = 0;
  let evePowerStandardError = 0;
  if (c.design === "baseline") {
    // Same assumed side-leakage and end-access geometry as the jacket case,
    // but without the water layer between the leak and Eve.
    eveSideLeakagePowerFraction = c.sideLeakageFraction * geometricCapture;
    eveEndBypassPowerFraction = c.endAccessFraction;
    evePowerFraction = eveSideLeakagePowerFraction + eveEndBypassPowerFraction;
  } else if (c.design === "jacket") {
    const sidePath = c.sideLeakageFraction * transport.eveCapturedFraction * geometricCapture;
    const endBypass = c.endAccessFraction;
    eveSideLeakagePowerFraction = sidePath;
    eveEndBypassPowerFraction = endBypass;
    evePowerFraction = sidePath + endBypass;
    // Propagate the binomial Monte Carlo uncertainty in Eve angular capture
    // through the configured side-leakage and geometric-capture factors.
    evePowerStandardError = c.sideLeakageFraction * geometricCapture * transport.captureStandardError;
  } else {
    // Water-core path: Beer-Lambert attenuation acts over the full link length.
    const coreDistanceMm = c.linkDistanceM * 1000;
    const coreWater = waterLayerTransmission({
      thicknessMm: coreDistanceMm,
      absorptionM1: c.absorptionM1,
      scatteringM1: c.scatteringM1,
      scatterCollection: 0
    });
    bobPowerFraction = coreWater.ballistic * water.interfaceTransmission;
    // External observer is modelled as weak side-coupling plus exposed-end bypass.
    eveSideLeakagePowerFraction = c.sideLeakageFraction * geometricCapture;
    eveEndBypassPowerFraction = c.endAccessFraction;
    evePowerFraction = eveSideLeakagePowerFraction + eveEndBypassPowerFraction;
  }
  bobPowerFraction = clamp(bobPowerFraction, 0, 1);
  evePowerFraction = clamp(evePowerFraction, 0, 1);

  const bobBer = estimateBer(bobPowerFraction, c.noiseStd, c.bits, c.seed);
  const eveBer = estimateBer(evePowerFraction, c.noiseStd, c.bits, c.seed);
  return {
    design: c.design,
    thicknessMm: c.thicknessMm,
    bits: c.bits,
    bobPowerFraction,
    evePowerFraction,
    eveSideLeakagePowerFraction,
    eveEndBypassPowerFraction,
    evePowerStandardError,
    evePowerCi95: { lower: Math.max(0, evePowerFraction - 1.96 * evePowerStandardError), upper: Math.min(1, evePowerFraction + 1.96 * evePowerStandardError) },
    bobBer,
    eveBer,
    eveBitRecovery: 1 - eveBer,
    geometricCapture,
    water,
    eveToBobPowerRatio: bobPowerFraction > 0 ? evePowerFraction / bobPowerFraction : null,
    modelNotes: [
      "Air-core jacket leaves the axial legitimate beam in air; only configured side leakage crosses the water.",
      "End-access leakage bypasses the water jacket.",
      "Water-side leakage is estimated using planar-slab Monte Carlo transport; it is not a cylindrical optical model.",
      "BER is a seeded OOK-like Monte Carlo proxy, not a calibrated receiver or security proof."
    ]
  };
}

export function runWaterComparison(config = {}) {
  return ["baseline", "jacket", "watercore"].map((design, index) =>
    simulateWaterSecurity({ ...config, design, seed: (config.seed ?? 20261205) + index * 7919 })
  );
}

export function runThicknessSweep(config = {}, thicknessesMm = [0.2, 0.5, 1, 2, 5, 10]) {
  return thicknessesMm.map((thicknessMm) =>
    simulateWaterSecurity({ ...config, design: "jacket", thicknessMm })
  );
}
