# SyndromeLab

A quantum circuit simulator that runs in the browser, with a laboratory for quantum error correction. By Parfait Atchade-Adelomou.

**Open it:** https://pifparfait.github.io/syndromelab/

- **Circuit:** drag more than 70 gates onto the wires and see the state, its formula at every step, amplitudes, Bloch spheres, noise and measurement. The OpenQASM code can be edited next to the circuit, and exported to Qiskit, Cirq, Braket, Q#, CUDA-Q, PennyLane and Stim. A circuit can also be rewritten as joint Pauli measurements with prepared states, with arrows from each result to the steps that depend on it, and the number of T states reduced with the TOHPE and FastTODD methods of [Vandaele (2025)](https://quantum-journal.org/papers/q-2025-09-16-1860/). That list can be saved as a file for the [PPM Playground](https://pauli-playground.pennylane.ai/) of PennyLane.
- **Error correction:** surface, colour, bivariate bicycle (including the [[144,12,12]] gross code), tesseract, small and custom codes, a decode-it-yourself mode, repeated rounds and threshold simulation.
- **Optimal codes:** a map of the best code of up to seven qubits for biased noise, with a proven guarantee.
- **Guide:** [how to use each part](https://pifparfait.github.io/syndromelab/#guide), with examples that open with a click.

English, Spanish and French. There is nothing to install or build: serve this folder with any web server, for example `python3 -m http.server`.
For questions, errors or ideas, [open an issue](https://github.com/pifparfait/syndromelab/issues/new).

The circuit editor is inspired by [Quirk](https://algassert.com/quirk), and the CHSH, quantum eraser and symmetry breaking examples are adapted from it (Apache License 2.0). The QAOA and H₂ examples use the problems of the [PennyLane demos](https://pennylane.ai/qml/demonstrations). The programs were written with the assistance of Claude (Anthropic).
