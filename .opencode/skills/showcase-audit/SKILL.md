---
name: showcase-audit
description: Use when changing a default build, published screenshot, report or demo.
---

Input: Current checkout and the review build; record the commit and relevant source date.

Tools: local files and the fixed CLI below, run from the repository root. No remote writes, scheduled crawl, personal inventory or nested agents.

Steps: Inspect clean start and empty storage, then a saved draft and a deep link. Examine gallery labels and exported images in Chrome. Distinguish archived catalog IDs from active defaults.

Example: `node tools/lab.mjs audit-showcase`

Output: audit-showcase evidence, scope, units, unresolved constraints, reproduction and PASS/PARTIAL/FAIL/BLOCKED.

Failure: Never erase saved drafts or collect renderer identities. Flag private paths in published reports.

Test: Old explicit profiles reopen; empty storage selects flagship.
