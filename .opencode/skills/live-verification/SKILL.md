---
name: live-verification
description: Verify published RC downloads, GitHub Packages and Pages against tested bytes.
---
Input: tag, release SHA, checksums and live URL. Read-only in temporary storage. Download assets afresh, verify checksums against local originals, unpack and rerun offline Chrome. Check the registry verification log and compare both live HTML responses to the Web ZIP, then exercise TR/EN, mobile, deep links and saved drafts. Record each URL, SHA and result. On mismatch stop promotion, retain old links and report the affected channel.
