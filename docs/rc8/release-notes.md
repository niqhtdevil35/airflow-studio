# Poyraz Flow 8 RC8 · draft for review

This candidate has no published release. [Live gallery](https://niqhtdevil35.github.io/airflow-studio/) and [downloads with checksums](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2) remain on RC2.

1. **Check fit.** Select a fan in Mount to see the slot, clearance and reason an export is unavailable. [Example](repair.webp).
2. **Compare one change.** Open O11D at 1450 RPM, select **A/B slice** and inspect 950 RPM. Use the same depth for both runs. Orange in the difference view means slower flow at B.
3. **Check the evidence.** Open **Heat & data** to see where 510 W goes. Load the included CSV to learn how room drift and repeatability affect a comparison.

![Shared XY plane through the rear fan, before and after lowering RPM](both.webp)

## Move a project safely

Export V8 JSON in the current editor. Keep the file and the old application folder. Extract the entire review artifact into a separate directory, open `Start.html`, choose the editor, then import a copy through **Profiller**. Check the case, fan directions, RPM, offsets and power. Confirm the layout if a draft is already present. Export to a fresh filename. To return, reopen the old editor with the untouched backup. Browser storage can differ between file paths.

## Troubleshooting and reproduction

- If two APNX fans overlap in the box export, inspect their depths in 3D. Both shipped APNX layouts require distinct planes. No verified rail dimensions are available. The 11-fan model exceeds the published capacity. [Mount report](mechanical.md).
- For a missing rear A/B control, set a fixed rear RPM or save A in the layers panel. Compare two states of the same case. Grey cells have no common sample. [Field limits](field.md).
- If the GPU path is unavailable, choose CPU in the 3D flow panel. Lowering graphics quality changes rendering only. [Performance](performance.md).
- Review the [build instructions](../../studio8/README.md), [gallery](gallery.md), [fresh solver results](foam.md) and [measurement protocol](validation.md). The grid target failed and we have no independent hardware readings. No cooling recommendation follows from this preview.
