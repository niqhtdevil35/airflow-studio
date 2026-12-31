---
name: github-publishing
description: Deliver an explicitly authorized GitHub prerelease without replacing assets.
---
Input: user publish instruction, verified checks, commit, package identity and hashes. Coordinator only. Follow docs/releasing.md in dependency order. Record reviewed SHAs, PR URLs, draft assets and digests. Publish as prerelease only after checking the draft. Monitor one Packages run and verify registry bytes. Stop on failed requirements or conflicting tags. Never bypass rules, overwrite, publish to npmjs.org or schedule delivery.
