---
name: release-packaging
description: Assemble and verify matching Windows and Web RC archives.
---
Input: clean tested SHA, empty directories, current Chrome PDF and MP4. Build locally only in preview or publish. Follow docs/releasing.md; run portable/release.py pack, then verify. Extract both, test Start, A/B, JSON round trip and the unsigned launcher. Record SHA-256, sizes, counts and platform. Stop on stale files, missing licenses, extra entries, mismatched HTML or private content.
