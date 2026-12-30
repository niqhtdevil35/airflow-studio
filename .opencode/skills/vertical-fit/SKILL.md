---
name: vertical-fit
description: Use when checking a riser, bracket, tilt or GPU clearance.
---

Input: flagship; record the commit and relevant source date.

Tools: local files and the fixed CLI below, run from the repository root. No remote writes, scheduled crawl, personal inventory or nested agents.

Steps: Read the kit revision in docs/hardware/mounts.md. Trace anchor to hinge, fan rim and glass. Check riser length, expansion slots, radiator, plug and bend clearance independently.

Example: `node tools/lab.mjs check-gpu-mount flagship`

Output: check-gpu-mount evidence, scope, units, unresolved constraints, reproduction and PASS/PARTIAL/FAIL/BLOCKED.

Failure: Keep missing dimensions distinct from collisions. Never export a lossy case as validated CFD.

Test: Open glass removes the glass constraint; an unsupported tilt must not be clamped silently.
