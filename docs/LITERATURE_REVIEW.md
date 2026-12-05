# Literature review — initial reading map

This is a starting bibliography, not a claim of exhaustive coverage or novelty.

## Quantum one-way functions and state primitives

Nikolopoulos, G. M. (2026), *Quantum One-Way Functions and Related Cryptographic Primitives*.
https://arxiv.org/abs/2608.05754

Review of quantum one-way functions, one-way state generators, pseudorandom quantum states and efficiently indistinguishable state pairs. It emphasizes that bounded-copy information-theoretic one-wayness and computational one-wayness use different adversarial models. It also discusses physical realizability and noise.

## Quantum trapdoor functions

Coladangelo, A. (2023), *Quantum trapdoor functions from classical one-way functions*, IACR ePrint 2023/282.
https://eprint.iacr.org/2023/282

Defines a quantum trapdoor function and constructs one from quantum-secure classical one-way functions. Important warning for this project: a trapdoor and a formal inversion game are separate requirements; complex quantum dynamics alone do not provide them.

## Quantum-computable one-way functions

Kretschmer, W., Qian, L. and Tal, A. (STOC 2025), *Quantum-Computable One-Way Functions without One-Way Functions*.
https://doi.org/10.1145/3717823.3718144

A theoretical oracle result showing quantum-computable quantum-secure trapdoor one-way functions in a relativized setting with P = NP. This is a complexity-theoretic separation result, not a directly implementable cryptographic scheme.

## Questions for the next review iteration

- What assumptions underlie quantum one-way state generators and EFI pairs?
- Which constructions require bounded copies, quantum public keys or authenticated quantum channels?
- What average-case hardness results exist for physically motivated state-preparation families?
- What is known about inversion of Ising-model, tensor-network, boson-sampling and random-circuit output distributions?
- Which attacks exploit noise, approximate state learning or classical shadows?
- What practical primitive can be built without assuming a quantum communication channel?
