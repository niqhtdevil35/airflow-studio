---
name: source-audit
description: Use when reviewing a publisher, source link or redistribution permission.
---

Input: filtre; record the commit and relevant source date.

Tools: local files and the fixed CLI below, run from the repository root. No remote writes, scheduled crawl, personal inventory or nested agents.

Steps: Identify the canonical domain and section. Check robots, terms, date, permission and any stricter publisher limits before retrieval. Record review status and code area.

Example: `node tools/lab.mjs research-hardware filtre`

Output: research-hardware evidence, scope, units, unresolved constraints, reproduction and PASS/PARTIAL/FAIL/BLOCKED.

Failure: A sitemap alone grants no reuse; 403 ends work on that domain.

Test: A denied page yields a link and a blocked status, zero measurements.
