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
