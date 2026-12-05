import { runWaterComparison, runThicknessSweep, simulateWaterSecurity } from "./water-security.js";

self.addEventListener("message", event => {
  const { id, action, config, thicknesses = [] } = event.data;
  try {
    let result;
    if (action === "run") {
      result = simulateWaterSecurity({ ...config, design: "jacket" });
    } else if (action === "compare") {
      result = runWaterComparison({ ...config, photonPackets: 2500 });
    } else if (action === "sweep") {
      result = runThicknessSweep({ ...config, photonPackets: 2500 }, thicknesses);
    } else if (action === "initial") {
      const current = simulateWaterSecurity({ ...config, design: "jacket", photonPackets: 1200 });
      const sweep = runThicknessSweep({ ...config, photonPackets: 600 }, thicknesses);
      result = { current, sweep };
    } else {
      throw new Error("Unknown simulation action: " + action);
    }
    self.postMessage({ id, action, result });
  } catch (error) {
    self.postMessage({ id, action, error: error instanceof Error ? error.message : String(error) });
  }
});
