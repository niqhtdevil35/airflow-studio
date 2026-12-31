---
name: visual-regression
description: Use when reviewing Chrome renders or gallery framing.
---

Input: Current checkout and the review build; record the commit and relevant source date.

Tools: local files and the fixed CLI below, run from the repository root. No remote writes, scheduled crawl, personal inventory or nested agents.

Steps: Build a fresh dist directory with portable/build.py. Capture the same camera, lighting, DPR and reduced motion. Open the files and inspect fan orientation, support, labels, clipping and cable contact.

Example: `node tools/lab.mjs capture-showcase`

Output: capture-showcase evidence, scope, units, unresolved constraints, reproduction and PASS/PARTIAL/FAIL/BLOCKED.

Failure: Missing Chrome or a stale profile blocks visual acceptance. Do not substitute mockups.

Test: Horizontal and tilted renders must differ while the case corners stay fixed.
