# AirShield — Optical Security Lab

A browser-based, reproducible research prototype for exploring an optical communication corridor with atmospheric turbulence, water interfaces, a passive/active observer and simple anomaly monitoring.

**Live-ready static web app:** no backend, no API keys, no build step. Open `index.html` through a local web server or deploy the repository with GitHub Pages.

## Run locally

Because the application uses JavaScript ES modules, serve the folder over HTTP:

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## Features

- Three structures: free-space baseline, air core with water jacket, and water core with air cladding.
- Fresnel reflection and Snell refraction calculations.
- Critical-angle / total-internal-reflection checks.
- Simplified lognormal atmospheric scintillation and beam-wander model.
- Gaussian-beam aperture-capture estimate for Eve.
- Passive observation, injection and jamming scenarios.
- Threshold-based anomaly monitor.
- OOK-style BER proxy, received-power history and deterministic 1,200-sample comparisons.
- CSV export.
- Responsive browser dashboard.

## Important model boundaries

This is an educational/research simulation, not a validated optical engineering package or a cryptographic security proof.

- A smooth air-water boundary reflects only about 2% at normal incidence for the default refractive indices. Most light is transmitted.
- An air core surrounded by water is not a total-internal-reflection waveguide. TIR requires propagation from a higher-index medium toward a lower-index medium; the water-core design is the relevant idealised geometry.
- The atmospheric channel uses a simplified lognormal scintillation approximation and a toy beam-wander term. It is not a full Gamma-Gamma, Rytov, phase-screen or split-step Fourier solver.
- Eve's capture is a geometric Gaussian-aperture estimate. It does not model a complete optical receiver, coherent detection, adaptive optics or arbitrary side-channel access.
- The BER is an illustrative OOK proxy, not a calibrated detector model.
- Alert rate is not attack-detection probability unless a defined attack/benign labelled dataset and confusion matrix are used.
- No physical interception-prevention or information-theoretic secrecy claim is made.

The simulation PRNG is seeded for reproducibility and is **not** suitable for cryptographic key generation.

## Physical-layer key-generation demonstrator

The additional key lab creates synthetic correlated Gaussian channel observations for Alice and Bob and a spatially decorrelated observation for Eve. It demonstrates median quantisation, QBER calculation, an explicitly toy reconciliation leakage budget, SHA-256 digest compression, HMAC transcript authentication and an AES-GCM encrypt/decrypt round trip using the derived demo material.

**This is not a secure key-generation protocol.** The deterministic PRNG is not cryptographically secure; the observations are generated in software, not measured from air or a physical optical channel; the reconciliation step is not an error-correcting code; SHA-256 digest compression is not a proven privacy-amplification extractor; the HMAC bootstrap is a hard-coded demonstration secret; and the simulator does not estimate Eve's conditional min-entropy. The reported remaining bits are a heuristic display, not a security bound. Never use this demo key to protect real information.

## Research comparisons

Use **Run comparison** to compare the three structures under the same high-level scenario settings. The comparison is useful for identifying model behaviour and hypotheses; it does not establish that water provides a security advantage. Inspect legitimate received power, Eve's estimated captured power, BER proxy, alert rate and outage rate together.

## Roadmap

1. Validate and document the optical propagation assumptions.
2. Add phase-screen / split-step Fourier atmospheric propagation.
3. Replace simplified fading with a validated turbulence model and measured parameter ranges.
4. Add receiver noise, aperture integration and a calibrated modulation/detection model.
5. Separate passive eavesdropping, injection, jamming and benign turbulence datasets.
6. Evaluate false-positive and detection probabilities using labelled trials.
7. Add an authenticated PQC handshake and AES-GCM data tunnel only after the physical channel model is specified.

## License

MIT.