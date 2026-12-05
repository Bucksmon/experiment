# Water-boundary security experiment

## Research question

Does an air-core optical communication path surrounded by a water jacket reduce the ability of a lateral external observer to recover transmitted bits, while preserving the legitimate receiver's performance?

This is narrower than claiming that water is intrinsically secure. The jacket is modelled as a lossy/scattering medium encountered by **side-leaked light**. The intended axial beam remains in the air core. An attacker with access to exposed ends can bypass the jacket.

## Current model

- Normal-incidence Fresnel transmission at air/water interfaces.
- Beer-Lambert ballistic transmission: T = exp[-(mu_a + mu_s) d].
- An analog Monte Carlo slab-transport model: photon free paths, absorption events, Henyey–Greenstein angular scattering, Fresnel reflection/refraction at both boundaries, and Eve angular acceptance.
- A separately retained Beer–Lambert ballistic reference for checking the transport model.
- A configured side-leakage fraction and exposed-end bypass fraction.
- A simple lateral receiver collection geometry.
- A seeded OOK-like Monte Carlo bit-error estimate for Bob and Eve.
- Comparison of free-space, air-core/water-jacket and water-core/air-cladding geometries.

The Monte Carlo slab is a one-dimensional planar approximation of a thin radial water jacket. It does not yet model cylindrical curvature, polarization-dependent wave propagation, coherent interference, roughness, bubbles, wavelength dispersion or a complete 3-D receiver aperture. Its angular acceptance is a simplified receiver model. Monte Carlo uncertainty is reported as a binomial standard error; increase photon packets and repeat seeds for confidence intervals.\n\nThe water coefficients are user inputs. The default values are illustrative placeholders, not a claim about a particular water sample at 532 nm. Replace them with measured, wavelength-specific coefficients before drawing physical conclusions.

## Critical assumptions and caveats

1. A water jacket around an air core does not create TIR confinement. The axial signal stays in air in this simplified geometry.
2. The jacket can only attenuate light that actually crosses the water layer. The side-leakage fraction is an explicit assumption and must be measured.
3. Open ends, connectors, joints and other bypass paths can defeat the jacket. The exposed-end fraction is explicit.
4. Scattering can redirect photons toward an attacker rather than simply destroy them. The slab model samples scattering direction, but it is still a simplified 1-D transport geometry rather than full 3-D radiative transfer.
5. The water-core geometry is a distinct system. Its Beer-Lambert loss is applied over the full link length, with a simple interface term.
6. BER is a toy seeded OOK receiver model. It is not a calibrated detector, a proof of secrecy, or a substitute for mutual-information / secrecy-capacity analysis.

## First hypotheses to test

- H1: For clear water and millimetre-scale jacket thickness, attenuation of side-leaked light is negligible.
- H2: A highly scattering/turbid jacket may reduce ballistic leakage but can increase diffuse optical paths and should not automatically be treated as more secure.
- H3: Exposed-end access can dominate lateral leakage and erase any jacket advantage.
- H4: A water-core link trades a different propagation regime and water absorption/scattering losses against any possible reduction in external side coupling.

## Validation required before claims

Measure water absorption and scattering at the operating wavelength; characterize the actual tube/window material and interfaces; quantify side leakage with a calibrated photodetector around the circumference; measure end bypass; calibrate Bob and Eve receiver noise and BER; repeat trials with confidence intervals; and test deliberate optical injection and scattering-based collection.

No result from this simulation establishes physical interception prevention or information-theoretic confidentiality.


## Experimental workflow and what each control tests

The browser page exposes three distinct analyses. They answer different questions and their outputs must not be mixed.

### A. Run current experiment

This is one controlled simulation at the currently selected slider values.

- **Independent inputs:** jacket thickness, incident angle and spread, absorption coefficient, scattering coefficient, side-leakage fraction, exposed-end bypass fraction, Eve offset, Eve aperture, receiver-noise amplitude and bit count.
- **Primary outcomes:** Bob's received-power fraction, Eve's estimated received-power fraction, and the Bob/Eve OOK bit-error-rate proxies.
- **Transport diagnostics:** outer-boundary transmission, Eve angular capture, entry reflection, return through the inner boundary, absorption and safety-cap truncation.
- **Purpose:** inspect one scenario and test sensitivity by changing one input at a time while holding all other inputs fixed.

The run is not a physical experiment. It is a deterministic simulation using the configured seed.

### B. Compare three geometries

This runs the same scenario settings against:

1. Free-space baseline.
2. Air core surrounded by a water jacket.
3. Water core with air cladding.

The table contains all three results. The headline metrics show the air-core/water-jacket result. This comparison asks whether the proposed jacket behaves differently from the two reference geometries under the model assumptions. The water-core design is a different propagation architecture, not simply a thicker jacket.

### C. Run thickness parameter study

This evaluates eight jacket thicknesses: 0.2, 0.5, 1, 2, 5, 10, 15 and 20 mm. All other selected parameters are held constant. The graph plots Eve's estimated received power against thickness; the table gives the values and approximate 95% Monte Carlo intervals.

A nearly flat curve is not automatically a UI failure and should not be edited into a stronger-looking result. The current page defaults use an explicitly illustrative turbid-water scenario (absorption 0.05 m⁻¹, scattering 10 m⁻¹), 10% side leakage, 0.1% exposed-end bypass, and a 1 cm Eve offset so the thickness-dependent side path is not masked by the bypass term. These are demonstration settings, not universal clear-water properties or measured coefficients. Restore low scattering or increase end bypass to test why a curve becomes flat. Stronger scattering can also redirect light into an observer's acceptance cone, so lower ballistic transmission does not necessarily mean lower total intercepted power. The assumptions panel now reports the actual sweep range, photon count, Eve-power change, and side-leakage versus end-bypass contributions.

## Recommended test matrix for the research proposal

Run these as separate controlled conditions. For each row, change the named independent variable and keep the other inputs constant. Export the CSV after each analysis and record the exact parameter values.

| Test | Independent variable | Hold constant | Main dependent outcomes | Hypothesis / question |
|---|---|---|---|---|
| T1 Baseline geometry | Geometry | Link and receiver settings | Bob/Eve power, BER | Does the jacket model differ from free space? |
| T2 Thickness response | Jacket thickness, 0.2–20 mm | Water coefficients, leakage, Eve geometry | Eve power and 95% interval | Does thickness measurably change lateral interception? |
| T3 Absorption sensitivity | Absorption coefficient | Thickness, scattering, receiver | Ballistic and outer transmission, Eve power | Does absorption reduce the escaping signal? |
| T4 Scattering sensitivity | Scattering coefficient | Thickness, absorption, Eve geometry | Outer transmission, angular capture, Eve power | Does scattering reduce or redirect energy toward Eve? |
| T5 Incidence sensitivity | Incident angle and spread | Water coefficients, thickness | Reflection, transmission, Eve capture | How sensitive is leakage to ray direction? |
| T6 End-bypass challenge | Exposed-end bypass fraction | Other inputs | Eve power and BER | Can end access dominate or defeat the jacket effect? |
| T7 Side-leakage sensitivity | Side-leakage fraction | Water and Eve settings | Eve power and BER | Does any apparent advantage depend on the assumed leakage fraction? |
| T8 Observer geometry | Eve offset and aperture | Optical parameters | Eve power and BER | How does receiver placement/collection area affect interception? |
| T9 Receiver robustness | Noise amplitude and bit count | Optical scenario | Bob/Eve BER | Does the receiver model preserve the legitimate link while limiting Eve? |

T1–T9 are simulation experiments. They are not nine independent proofs of security. The side-leakage and end-bypass fractions are assumed inputs in this version; until they are measured or justified, conclusions involving them are conditional.

## Reproducibility and statistical reporting

- The pseudo-random generator is seeded. The same configuration and seed should reproduce the same output.
- The slab transport reports binomial standard errors for outer transmission and Eve angular capture. The page propagates the capture standard error through the side-leakage and geometric-capture factors and displays an approximate 95% interval for Eve power.
- These intervals quantify finite Monte Carlo sampling uncertainty only. They do not include uncertainty in refractive index, water coefficients, leakage assumptions, geometry, model structure or detector calibration.
- Use a convergence check before relying on small differences: repeat the same condition with increasing photon-packet counts (for example 1,000, 5,000, 10,000 and 50,000) and confirm that the estimated values and intervals stabilise.
- For a stronger study, repeat each condition across multiple independent seeds and report the mean, standard deviation and confidence interval across seed-level estimates. Do not treat photons from one simulation as independent physical laboratory trials.
- Keep the exported CSV files unchanged. Record the code commit, date, browser version, configuration, seed, packet count and any deviations in a separate lab log.

## What to put in the proposal

**Aim:** Evaluate, using a reproducible optical transport simulation, whether a water boundary around an air-core optical link can reduce lateral signal interception without materially degrading the legitimate receiver.

**Research question:** Under what combinations of water optical coefficients, jacket thickness, leakage geometry and observer placement does a water jacket change the estimated optical power available to a passive lateral observer, and what is the effect on Bob/Eve BER proxies?

**Null hypothesis (H0):** Under matched model conditions, the water jacket does not produce a meaningful reduction in Eve's estimated received power relative to the free-space baseline.

**Alternative hypothesis (H1):** Under at least some defined and physically plausible conditions, the water jacket reduces Eve's estimated received power while maintaining acceptable Bob received power and BER.

**Method:** Implement a seeded Monte Carlo planar-slab transport model with Fresnel boundary interactions, Beer–Lambert reference attenuation, absorption, directional scattering, a simplified Eve acceptance model and a seeded OOK BER proxy. Conduct geometry comparison and one-factor-at-a-time sensitivity studies. Export all outputs as CSV and report Monte Carlo uncertainty.

**Evaluation:** Compare Eve power and BER alongside Bob power and BER. Report confidence intervals, sensitivity to assumed leakage/bypass values, and convergence with packet count. A claimed benefit is not supported if it is smaller than the numerical uncertainty, depends only on an arbitrary leakage assumption, or is offset by increased diffuse capture or legitimate-link degradation.

**Limitations and validation path:** The simulator is a hypothesis-exploration tool. Before making physical claims, measure wavelength-specific absorption/scattering coefficients, characterize the tube and interfaces, measure lateral leakage and end bypass, and calibrate both receivers. A later physical prototype should use controlled optical sources, calibrated photodetectors, documented geometry and repeatable measurements. This model alone cannot establish confidentiality, secrecy capacity or resistance to an adaptive attacker.
