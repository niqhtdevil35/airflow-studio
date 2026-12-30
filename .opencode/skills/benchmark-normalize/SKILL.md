---
name: benchmark-normalize
description: Use when comparing fan or sensor readings from different fixtures.
---

Input: fan; record the commit and relevant source date.

Tools: local files and the fixed CLI below, run from the repository root. No remote writes, scheduled crawl, personal inventory or nested agents.

Steps: Record raw units and uncertainty, convert to SI, separate operating point, sensor, ambient, revision and noise distance. Match every condition before comparing.

Example: `node tools/lab.mjs research-hardware fan`

Output: research-hardware evidence, scope, units, unresolved constraints, reproduction and PASS/PARTIAL/FAIL/BLOCKED.

Failure: Unknown is null. Never pool incompatible stands or convert a surface reading into junction temperature.

Test: 1 L/s = 0.001 m³/s; reject absolute °C versus ΔK.
