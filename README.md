# SyndromeLab

A quantum circuit simulator that runs in the browser, with a laboratory for quantum error correction. By Parfait Atchade-Adelomou.

**Open it:** https://pifparfait.github.io/syndromelab/

- **Circuit:** drag gates onto the wires and see the state, its formula at every step, amplitudes, Bloch spheres, noise and measurement. The OpenQASM code can be edited next to the circuit, and exported to Qiskit, Cirq, Braket, Q#, CUDA-Q, PennyLane and Stim.
- **Error correction:** surface, Steane, Shor and custom codes, a decode-it-yourself mode, repeated rounds and threshold simulation.
- **Optimal codes:** a map of the best code of up to seven qubits for biased noise, with a proven guarantee.

English, Spanish and French. There is nothing to install or build: serve this folder with any web server, for example `python3 -m http.server`.
The circuit editor is inspired by [Quirk](https://algassert.com/quirk). The programs were written with the assistance of Claude (Anthropic).
