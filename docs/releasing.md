# Poyraz Flow prereleases

Only the coordinator may publish to `niqhtdevil35/airflow-studio`. Commands describe agent tasks. Never execute the mode as shell text. Use the registered OpenCode release-manager role. Confirm the user's exact mode before any write. Do not start a scheduler, change permissions or approve VisualCI images automatically.

## `/poyraz-release check`

Read-only, also used for empty or invalid arguments. Load release-inventory. Verify origin, worktrees, uncommitted paths, PR bases, head SHAs and checks, tags, releases and their assets. Compare the registry and both Pages files separately. `portable/package.json` determines the candidate; `docs/public-version.txt` records the last verified download for README checks. Preserve the latter during preview. If a tag already exists compare its commit and artifacts before deciding whether any work remains. Leave unrelated work and Studio 6 intact.

## `/poyraz-release preview`

Run check first. Load product-copy and release-packaging. Isolate work in a clean branch and use fresh directories. Install the locked dependencies from `.github/workflows/checks.yml`. Run every applicable step, including archive replay, plus `python -B portable/build.py BUILD --windows --test` on Windows. Use `node portable/check.mjs BUILD`, `node portable/check-lab.mjs BUILD`, `node portable/check-pages.mjs BUILD` and `node portable/visualci.mjs BUILD SNAPSHOTS chrome`. Run `/audit-showcase` and `/capture-showcase` only with the new build in the isolated checkout's `dist`. Inspect actual Chrome captures for privacy and fit. No personal telemetry or vendor CAD in Portable.

```sh
python -m pip install --only-binary=:all: -r portable/media-requirements.txt
python -B -m unittest tools.test_plates tools.test_release
node --test portable/promo.test.mjs
node portable/promo.mjs BUILD MEDIA flagship product tr product
ffmpeg -v error -framerate 12 -i MEDIA/frames/%03d.jpg -an -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart MEDIA/Poyraz-Flow-8.mp4
python -B portable/plates.py MEDIA ART C:/Windows/Fonts/segoeuib.ttf
node portable/guide.mjs MEDIA/Poyraz-Flow-8-TR.pdf
python -B portable/release.py pack BUILD MEDIA
python -B portable/release.py verify BUILD MEDIA
```

Use the actual package version or omit the last parameter. Arguments after MEDIA select the profile, camera preset, language, scene lighting and version. The two covers use the product and flow layers. `media.json` records the profile, scene style (including its lighting), camera, seed, language, dimensions and size. Inspect both at 480 px. Keep the frames outside Git. Check extracted ZIPs, offline edit, A/B and JSON restore, plus the unsigned launcher. Review the exact diff and licenses. Push a feature branch, reuse the corresponding PR if present, request one review, check the latest head and retest a clean checkout. Stop here in preview.

`plates.py` also writes `MEDIA/video.json` with the capture version, size and SHA-256 of the encoded MP4. Keep this local record with the tested build. Copy it into the fresh download directory before running `verify` on the five downloaded assets. The preview in `docs/rcN/tour/media.json` can have a different video size. Verify each Windows archive against its own build; recompiling the launcher can change its bytes.

## `/poyraz-release publish`

Requires a direct user request. Load github-publishing and live-verification. Complete preview. Recheck ancestry and required checks after each dependent PR moves to main. Never force, bypass rules, delete base branches or merge unrelated changes. Record the final tested main SHA, both OS jobs and actual review coverage. Regenerate the files from that SHA. Stop on failure. Create a tag at that commit and a draft prerelease only once. Compare every uploaded asset name, size and SHA-256 to the originals. Reuse identical files; halt on conflicts. Publish as prerelease. Keep earlier downloads available.

Wait for the release-triggered Packages run. Only retry manually on that tag after a failed or missing run. Verify the clean-cache package log. Download every asset again, compare to trusted local hashes and repeat verification and offline tests. Only then dispatch `pages.yml` on main. Compare the live HTML bytes to the Web ZIP and test both languages, mobile navigation, deep links and cached responses. Update public-version, download links and release status together in a separate PR after live verification. Record its SHA separately. If promotion fails, keep the old links, report the failing channel and resume only the incomplete step. To restore Pages use a reviewed PR selecting the last verified Web release and digest, then repeat the live checks. Never replace a release asset.
