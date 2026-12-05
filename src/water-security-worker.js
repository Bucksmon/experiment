import { runWaterComparison, runThicknessSweep, simulateWaterSecurity } from "./water-security.js";

self.addEventListener("message", event => {
  const { id, action, config, thicknesses = [] } = event.data;
  const progress = message => self.postMessage({ id, action: "progress", progress: { message } });
  try {
    let result;
    if (action === "run") {
      result = simulateWaterSecurity({ ...config, design: "jacket", photonPackets: config.photonPackets });
    } else if (action === "compare") {
      const designs = ["baseline", "jacket", "watercore"];
      result = designs.map((design, index) => {
        progress("Geometry comparison: " + (index + 1) + " of 3 designs…");
        return simulateWaterSecurity({
          ...config, design, photonPackets: config.photonPackets,
          seed: (config.seed ?? 20261205) + index * 7919
        });
      });
    } else if (action === "sweep" || action === "initial") {
      const count = action === "initial" ? Math.min(1200, config.photonPackets) : config.photonPackets;
      const points = [];
      for (let index = 0; index < thicknesses.length; index++) {
        const thicknessMm = thicknesses[index];
        progress("Thickness study: " + (index + 1) + " of " + thicknesses.length +
          " — " + thicknessMm + " mm");
        points.push(simulateWaterSecurity({
          ...config, design: "jacket", thicknessMm, photonPackets: count
        }));
      }
      if (action === "initial") {
        const current = simulateWaterSecurity({ ...config, design: "jacket", photonPackets: Math.min(1800, config.photonPackets) });
        result = { current, sweep: points };
      } else {
        result = points;
      }
    } else {
      throw new Error("Unknown simulation action: " + action);
    }
    self.postMessage({ id, action, result });
  } catch (error) {
    self.postMessage({ id, action, error: error instanceof Error ? error.message : String(error) });
  }
});
