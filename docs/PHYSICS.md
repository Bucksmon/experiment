# AirShield model notes

## 1. Interface optics

The simulator uses the Fresnel equations for an unpolarised plane wave at a smooth, lossless dielectric boundary. For incidence from medium 1 to medium 2:

`n_1 sin(theta_1) = n_2 sin(theta_2)`

The critical angle exists only when `n_1 > n_2`:

`theta_c = asin(n_2 / n_1)`

At normal incidence the reflectance is:

`R = ((n_1 - n_2) / (n_1 + n_2))^2`

With n_air = 1.0003 and n_water = 1.333, normal-incidence reflection is approximately 2.0%. This directly contradicts the idea that a thin water film acts as a highly reflective shield.

## 2. Geometry distinction

- **Air core + water jacket:** the central ray is in the lower-index air region. The air-to-water interface does not provide TIR confinement. The model applies two normal-incidence interface transmissions as a deliberately simplified slab approximation.
- **Water core + air cladding:** a water-core ray can undergo TIR when its internal incidence angle, measured from the interface normal, exceeds the water-to-air critical angle (approximately 48.7 degrees). A real cylindrical waveguide additionally requires ray geometry, surface quality, bends, mode structure and leakage modelling. The current model only flags the ideal TIR condition and applies a simple thickness-dependent loss.

## 3. Atmospheric channel

The simulator draws a lognormal intensity multiplier with unit mean:

`I = exp(sigma * G - sigma^2 / 2)`

where G is a standard normal variate. The variance parameter increases with the user-selected turbulence control and link distance. A separate Gaussian pointing-wander term is added.

This is a teaching approximation. It is not calibrated to a specific wavelength, aperture, C_n^2 profile, Rytov variance or outdoor link. It does not model correlated phase screens, inner/outer scales, beam-wave effects or temporal coherence.

## 4. Eavesdropper capture proxy

Eve's received fraction is approximated by the local intensity of a Gaussian beam at a lateral offset multiplied by an aperture-area factor. It is a geometry proxy only. It does not include a full receiver noise model, coherent receiver, optical amplification, beam splitter, scattering surfaces or all possible collection geometries.

A passive observer may collect a portion of the legitimate beam without measurably disturbing Bob's reception. Therefore a low anomaly score cannot be interpreted as proof that no interception occurred.

## 5. Security metrics

The current alert is a threshold on a synthetic disturbance score. The dashboard's "confidence" is a normalised distance from that threshold, not a calibrated probability.

The current BER value is a toy OOK-like proxy derived from an approximate SNR. It is not a validated communication BER.

No conditional entropy, mutual information, composable secrecy bound or secret-key rate is computed. The app does not establish cryptographic secrecy. Those require a more complete channel/attacker model and an explicit protocol including reconciliation leakage and privacy amplification.

## 6. Reproducibility

A seeded Mulberry32 generator is used to make simulation runs repeatable. It is intentionally not cryptographically secure and must never be used to create real cryptographic keys.

## 7. Validation targets

- Air-water normal-incidence reflectance: approximately 0.020.
- Water-air critical angle: approximately 48.7 degrees.
- Water-to-air incidence above critical angle: total internal reflection.
- Air-to-water incidence: no total internal reflection.
- Increasing Eve aperture should not decrease geometric capture at a fixed offset.
- Increasing Eve lateral offset should not increase Gaussian-aperture capture at fixed beam radius.
