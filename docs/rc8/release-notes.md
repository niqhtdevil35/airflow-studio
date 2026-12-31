# Poyraz Flow 8.0.0-rc.8 · Hardware Lab

[Live gallery](https://niqhtdevil35.github.io/airflow-studio/) · [RC8 prerelease, downloads and checksums](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.8) · [Previous RC2 downloads](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2)

1. **Explore eight new PCs.** Start with Flagship Gaming, Popular Desktop or the vertical GPU. Inspect fan slots, the estimated glass gap and riser route in the [workshop](../hardware/README.md). Bracket mounts disable detailed CFD.
2. **Compare one change.** Open O11D at 1450 RPM, select **A/B slice** and inspect 950 RPM. Use the same depth for both runs. Orange in the difference view means slower flow at B.
3. **Check the evidence.** Open **Heat & data** to trace the O11D reference load of 510 W. Flagship Gaming uses 646.67 W. Use the synthetic CSV to learn about room drift and repeatability.

![Flagship Gaming with the airflow overlay](tour/hero.webp)

The Web and Windows ZIPs include both offline pages, 30 profiles, licenses and a [Turkish illustrated guide](../guide.md). Windows adds an optional unsigned launcher. Verify the archive against `SHA256SUMS.txt` from the same release.

## Move a project safely

Export V8 JSON in the current editor. Keep the file and the old application folder. Extract the entire ZIP into a separate directory, open `Start.html`, choose the editor, then import a copy through **Profiller**. JSON import replaces the current layout immediately. Gallery links ask for confirmation when a draft exists. Check the case, fan directions, RPM, offsets and power. Export to a fresh filename. To return, reopen the old editor with the untouched backup. Browser storage can differ between file paths.

## Troubleshooting and reproduction

- If two APNX fans overlap in the box export, inspect their depths in 3D. The `apnx` and `apnx160` reference layouts require distinct planes. Airflow Lab leaves the forward roof slot empty. Rail dimensions remain unverified. The 11-fan model exceeds the published capacity. [Mount report](mechanical.md).
- For a missing rear A/B control, set a fixed rear RPM or save A in the layers panel. Compare two states of the same case. Grey cells have no common sample. [Field limits](field.md).
- If the GPU path is unavailable, choose CPU in the 3D flow panel. Lowering graphics quality changes rendering only. [Performance](performance.md).
- Review the [build instructions](../../studio8/README.md), [gallery](gallery.md), [fresh solver results](foam.md) and [measurement protocol](validation.md). The grid target failed and we have no independent hardware readings. No cooling recommendation follows from this preview.
