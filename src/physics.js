// AirShield physics core. These are explicit simplified models, not a full-wave Maxwell solver.
export const OPTICS = Object.freeze({ nAir: 1.0003, nWater: 1.333, defaultWavelengthNm: 532 });

export function criticalAngleDeg(nFrom, nTo) {
  if (nFrom <= nTo) return null;
  return Math.asin(nTo / nFrom) * 180 / Math.PI;
}

export function fresnelUnpolarized(n1, n2, incidentDeg) {
  const theta1 = incidentDeg * Math.PI / 180;
  const sin2 = (n1 / n2) * Math.sin(theta1);
  if (Math.abs(sin2) >= 1) return { reflectance: 1, transmittance: 0, totalInternalReflection: true };
  const theta2 = Math.asin(sin2);
  const rs = ((n1 * Math.cos(theta1) - n2 * Math.cos(theta2)) /
    (n1 * Math.cos(theta1) + n2 * Math.cos(theta2))) ** 2;
  const rp = ((n1 * Math.cos(theta2) - n2 * Math.cos(theta1)) /
    (n1 * Math.cos(theta2) + n2 * Math.cos(theta1))) ** 2;
  const reflectance = (rs + rp) / 2;
  return { reflectance, transmittance: 1 - reflectance, totalInternalReflection: false, theta2Deg: theta2 * 180 / Math.PI };
}

export function snell(n1, n2, incidentDeg) {
  const theta1 = incidentDeg * Math.PI / 180;
  const ratio = (n1 / n2) * Math.sin(theta1);
  if (Math.abs(ratio) > 1) return { refractedDeg: null, totalInternalReflection: true };
  return { refractedDeg: Math.asin(ratio) * 180 / Math.PI, totalInternalReflection: false };
}

// Reproducible PRNG for experiments. This is simulation randomness, NOT a cryptographic RNG.
export function mulberry32(seed = 0xA17A5) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function gaussian(random) {
  const u = Math.max(random(), 1e-12), v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function atmosphericSample(random, turbulence, distanceM) {
  // Lognormal scintillation approximation: unit-mean intensity multiplier.
  const sigma = Math.min(0.75, turbulence * Math.sqrt(Math.max(distanceM, 1) / 30) * 0.42);
  const g = gaussian(random);
  const scintillation = Math.exp(sigma * g - 0.5 * sigma * sigma);
  const wanderM = gaussian(random) * turbulence * Math.sqrt(distanceM) * 0.0018;
  return { scintillation, wanderM, sigma };
}

export function gaussianApertureCapture(offsetM, beamRadiusM, apertureRadiusM) {
  // Approximate fraction of a circular Gaussian beam captured by a small off-axis aperture.
  const w = Math.max(beamRadiusM, 1e-6);
  const r = Math.max(apertureRadiusM, 0);
  const localIntensity = Math.exp(-2 * (offsetM / w) ** 2);
  const areaFraction = 1 - Math.exp(-2 * (r / w) ** 2);
  return Math.max(0, Math.min(1, localIntensity * areaFraction));
}

export function simulateSample(config, random = Math.random) {
  const atmosphere = atmosphericSample(random, config.turbulence, config.distanceM);
  const beamRadiusM = 0.012 + config.distanceM * 0.00035;
  const pointingLoss = Math.exp(-2 * (atmosphere.wanderM / Math.max(beamRadiusM, 1e-5)) ** 2);
  const pathLoss = Math.exp(-config.distanceM / 180);
  const waterInterface = fresnelUnpolarized(OPTICS.nAir, OPTICS.nWater, 0).transmittance;

  let structureTransmission = 1;
  let guided = false;
  if (config.design === "jacket") {
    // Air-core/water-cladding is NOT a TIR waveguide. Include only two interface transmissions.
    structureTransmission = waterInterface * waterInterface;
  } else if (config.design === "watercore") {
    // Idealised guided core: this only indicates the TIR condition; leakage/roughness are separate losses.
    const critical = criticalAngleDeg(OPTICS.nWater, OPTICS.nAir);
    guided = config.internalIncidenceDeg >= critical;
    structureTransmission = guided ? Math.exp(-config.waterThicknessMm * 0.008) : 0.72;
  }

  const legitimate = Math.max(0, Math.min(1.2,
    pathLoss * pointingLoss * atmosphere.scintillation * structureTransmission));

  const eveCapture = gaussianApertureCapture(config.eveOffsetM / 100, beamRadiusM, config.eveApertureMm / 2000);
  const evePower = Math.max(0, legitimate * eveCapture);
  const injected = config.attack === "injection" || config.attack === "combined";
  const jamming = config.attack === "jamming" || config.attack === "combined";
  const injectionPower = injected ? config.attackPower * (0.25 + random() * 0.75) : 0;
  const jamPower = jamming ? config.attackPower * (0.35 + random() * 0.65) : 0;
  const observedDisturbance = injectionPower + jamPower + (random() < config.turbulence * 0.04 ? config.turbulence * 0.25 : 0);
  const received = Math.max(0, legitimate - jamPower * 0.35);
  const snr = received / (0.015 + jamPower * 0.5 + config.turbulence * 0.025);
  // Approximate OOK BER proxy. This is not a calibrated receiver/noise model.
  const ber = Math.min(0.5, 0.5 * Math.exp(-Math.max(0, snr) * 0.65));
  const threshold = 0.08 + (1 - config.sensitivity) * 0.55;
  const detected = observedDisturbance > threshold;
  return {
    legitimatePower: legitimate, receivedPower: received, evePower, eveCaptureFraction: eveCapture,
    ber, snr, disturbance: observedDisturbance, detected, threshold, guided,
    scintillation: atmosphere.scintillation, wanderM: atmosphere.wanderM,
    reflection: 1 - waterInterface, structureTransmission
  };
}

export function runBenchmark(config, samples = 1200, seed = 0xA17A5) {
  const designs = ["baseline", "jacket", "watercore"];
  return designs.map((design, index) => {
    const random = mulberry32(seed + index * 9973);
    let received = 0, eve = 0, ber = 0, detections = 0, outage = 0;
    for (let i = 0; i < samples; i++) {
      const result = simulateSample({ ...config, design }, random);
      received += result.receivedPower;
      eve += result.evePower;
      ber += result.ber;
      detections += result.detected ? 1 : 0;
      outage += result.receivedPower < 0.05 ? 1 : 0;
    }
    return {
      design, samples, meanReceived: received / samples, meanEve: eve / samples,
      meanBer: ber / samples, detectionRate: detections / samples, outageRate: outage / samples
    };
  });
}

export function validatePhysics() {
  const critical = criticalAngleDeg(OPTICS.nWater, OPTICS.nAir);
  const normal = fresnelUnpolarized(OPTICS.nAir, OPTICS.nWater, 0).reflectance;
  return {
    criticalAngle: critical,
    normalReflectance: normal,
    snellNormal: snell(OPTICS.nAir, OPTICS.nWater, 0).refractedDeg,
    totalInternalReflection: snell(OPTICS.nWater, OPTICS.nAir, 60).totalInternalReflection
  };
}