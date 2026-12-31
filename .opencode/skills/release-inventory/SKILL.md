---
name: release-inventory
description: Identify an RC candidate and its dependency chain before delivery.
---
Input: mode, origin and portable/package.json. Read-only. Compare status, worktrees, upstream, merge bases, remote tags, PR checks, releases, package versions and both live HTML files. Record version, SHA and URL separately. Stop on a different owner, competing writers or ambiguous ancestry. Reuse matching artifacts and resume only incomplete channels.
