import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../water-security.html", import.meta.url), "utf8");
const app = await readFile(new URL("../src/water-security-app.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../src/water-security-worker.js", import.meta.url), "utf8");

test("water experiment page contains every required application control and output", () => {
  const ids = [
    "thickness", "incidence", "spread", "absorption", "scattering", "leak", "end", "photon-packets", "seed",
    "offset", "aperture", "noise", "bits", "run", "compare", "sweep", "export",
    "run-status", "bob-power", "eve-power", "bob-ber", "eve-ber", "interpretation",
    "comparison", "chart", "assumptions"
  ];
  for (const id of ids) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing page element: " + id);
    assert.match(app, new RegExp('"' + id + '"'), "application does not reference element: " + id);
  }
});

test("water experiment page loads its module application", () => {
  assert.match(html, /<script type="module" src="\.\/src\/water-security-app\.js"><\/script>/);
});

test("application has a worker fallback and CSV export path", () => {
  assert.match(app, /new Worker\(/);
  assert.match(app, /runLocal\(pending\)/);
  assert.match(app, /function exportCsv\(/);
  assert.match(app, /createObjectURL\(/);
});

test("worker handles run, geometry comparison, thickness sweep and initial render", () => {
  for (const action of ['"run"', '"compare"', '"sweep"', '"initial"']) {
    assert.ok(worker.includes("action === " + action), "worker missing action " + action);
  }
  assert.match(worker, /action: "progress"/);
});


test("thickness sweep renders its parameter-specific assumptions and contribution breakdown", () => {
  assert.match(app, /function renderSweepAssumptions\(results\)/);
  assert.match(app, /renderSweepAssumptions\(result\)/);
  assert.match(app, /eveSideLeakagePowerFraction/);
  assert.match(app, /eveEndBypassPowerFraction/);
  assert.match(html, /id="assumptions"[^>]*>Run the thickness study/);
});


test("demonstration defaults are consistent and do not let end bypass dominate the study", () => {
  assert.match(html, /id="scattering"[^>]*value="10"/);
  assert.match(html, /id="leak"[^>]*value="10"/);
  assert.match(html, /id="end"[^>]*value="0\.1"/);
  assert.match(html, /id="offset"[^>]*value="1"/);
  assert.match(app, /scattering: 10/);
  assert.match(app, /leak: 10, end: 0\.1, offset: 1/);
  assert.match(html, /illustrative, deliberately more thickness-sensitive turbid-water scenario/);
});
