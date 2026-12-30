---
name: hardware-refresh
description: Use when a build needs a current SKU, board revision or compatibility refresh.
---

Input: Current checkout and the review build; record the commit and relevant source date.

Tools: local files and the fixed CLI below, run from the repository root. No remote writes, scheduled crawl, personal inventory or nested agents.

Steps: Check the exact manufacturer revision against docs/hardware/catalog.md. Compare the proposed bill of materials with the committed snapshot. Check cooler envelope, connectors, BIOS and RAM.

Example: `node tools/lab.mjs refresh-hardware`

Output: refresh-hardware evidence, scope, units, unresolved constraints, reproduction and PASS/PARTIAL/FAIL/BLOCKED.

Failure: Leave unverified dimensions unknown. Do not infer a board SKU from chip popularity.

Test: Two cards sharing a chip but using different coolers need distinct records.
