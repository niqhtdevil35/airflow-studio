# Poyraz Flow 8.0.0-rc.9 · Fan mounting surfaces

[RC9 release notes](../docs/rc9/release-notes.md)

[RC8 evidence and limits](../docs/rc8/progress.md) · [New OpenFOAM experiments](../docs/rc8/foam.md) · [RC8 prerelease](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.8)

`engine.js` supplies the pressure network, `validation.js` accounts for heat, `volume.js` samples the dimensionless field and `paired.js` compares two snapshots. `case-input.js` checks whether the chosen export can represent the fan geometry. `view.js` handles presentation and picking. See the [source and unit table](../docs/rc8/field.md).

The files under `pcCaseAirflow` build on the shared [Airflow Studio 6 sources](../studio6/). [The build script](../portable/build.py) combines both trees in a temporary directory, runs the candidate source tests with `--test`, removes restricted inputs and builds Portable. The original 6.0 tree stays intact.

```sh
python -m pip install -r examples/requirements.txt
npm ci --prefix studio6/pcCaseAirflow/studio
python portable/build.py dist --test
npm ci --prefix portable --ignore-scripts
node portable/check.mjs dist
```

Use a fresh output directory, Python 3.12, npm and Node 24. Add `--windows` on Windows with PowerShell 7 and the .NET Framework 4 compiler. Open `dist/Start.html` for the bilingual walkthrough or `dist/PoyrazFlow.html` for the Turkish editor. The last two commands require installed Chrome and test the **built** HTML offline, including JSON round trips, mobile viewport sizes, saved drafts and A/B comparison.

[Guide](../docs/guide.md) · [30 profiles](profiles/) · [Hardware Lab](../docs/hardware/README.md) · [Windows launcher](pcCaseAirflow/studio/Desktop.cs) · [Mount geometry](pcCaseAirflow/studio/mount.js) · [Source tests](pcCaseAirflow/studio/studio8.test.js) · [Browser checks](../portable/check.mjs)

## GitHub Packages

Use the [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Web.zip) for an anonymous download. The [npm registry](https://github.com/niqhtdevil35/airflow-studio/pkgs/npm/airflow-studio) requires [GitHub Packages authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry). After authenticating, run `npm pack @niqhtdevil35/airflow-studio@8.0.0-rc.8 --registry=https://npm.pkg.github.com --ignore-scripts`. Extract the `.tgz` and open `package/Start.html`. The npm distribution includes the two HTML files, profiles and notices. Both ZIPs also include the printable guide.

The [package check](../portable/check_package.py) compares every archive entry with the expected files and rejects missing, changed, repeated or unexpected entries. The release workflow downloads the published version into a fresh cache and repeats the check.

## Refresh gallery images

From the repository root, use a working Portable build and the locked browser tools above. The optional conversion step needs Pillow. New profiles can be imported into a previous build if they use existing parts. The [capture script](../portable/capture.mjs) runs in a fresh offline browser context.

```sh
node portable/render.mjs dist/PoyrazFlow.html out/renders
python -m pip install --only-binary=:all: -r portable/media-requirements.txt
python portable/images.py out/renders
python portable/build.py out/updated
node portable/capture.mjs out/updated out/screens
```

Review the images before committing. The [gallery generator](gallery/prepare.mjs) combines [eight showcase builds](gallery/showcase.json), [eight reference builds](gallery/models.json), reduced WebP images, V8 profiles and 19 points per layout. Eleven center fan variants bring the total to 513 samples. Within each layout only rear exhaust RPM varies. [Explorer](gallery/explorer.js) displays those points; [the editor](pcCaseAirflow/studio/main.js) solves again on every edit. `?lang=en#build/o11d/950/mid-0` opens the reference layout with two bottom intakes.

The [illustrative lead](pcCaseAirflow/studio/display-lead.js) keeps lower mounting space free for horizontal GPUs. On [Vision-M](https://lian-li.com/product/o11-vision-m/) it runs above the GPU; check PCIe slot and card thickness before installing fans. When cable modeling is enabled, user routing takes priority. The [clearance check](pcCaseAirflow/studio/compatibility.js) tests modeled cable tubes against lower fan envelopes. These simplified checks cannot certify connector bends or physical fit.

After updating `docs/guide.md` and the images in `docs/rc9/tour`, run `node portable/guide.mjs out/Poyraz-Flow-8-TR.pdf` to print the Turkish guide. It uses the same numbered sections and checks for page overflow.

## Numerical limits

[Compare the 16 runs side by side](../docs/results.md) · [Record a hardware comparison](../docs/measurement.md)

Of [16 archived OpenFOAM runs](results/), eleven met the candidate criteria. Both partition runs, the short radiator run, reference 48 and graded 38 failed. Inspect [reference 26](results/ref26.json), [38](results/ref38.json) and [48](results/ref48.json) before comparing block averages. The mesh study missed the 1 °C target (1.58 °C). [Solver](pcCaseAirflow/case8.py) · [Heat calculation](pcCaseAirflow/case8_heat.py). These summaries omit raw flux fields. CI replays 32 earlier cases separately.

Portable uses simplified shells. Contact checks against removed vendor triangles are unavailable. External pressure tables are excluded; enter your own curve or use estimates. The Windows companion uses port 17849 to coexist with the original candidate on 17848. Use JSON to transfer profiles. Physical A/B/A testing, Windows DPI testing on real displays and RTX 4070 performance remain open.
