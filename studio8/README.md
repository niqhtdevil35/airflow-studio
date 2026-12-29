# Airflow Studio 8.0-rc · source and results

The 48 changed or new files under `pcCaseAirflow` build on the shared [Studio 6 sources](../studio6/). [The build script](../portable/build.py) combines both trees in a temporary directory, runs the candidate source tests with `--test`, then builds Portable. The original 6.0 tree stays intact.

```sh
python -m pip install -r examples/requirements.txt
npm ci --prefix studio6/pcCaseAirflow/studio
python portable/build.py dist --test
```

Use a fresh output directory, Python 3.12, npm and Node 24. Add `--windows` on Windows with PowerShell 7 and the .NET Framework 4 compiler. The resulting HTML runs offline. [Guide](../docs/guide.md) · [16 profiles](profiles/) · [Windows launcher](pcCaseAirflow/studio/Desktop.cs) · [Mount geometry](pcCaseAirflow/studio/mount.js) · [Tests](pcCaseAirflow/studio/studio8.test.js).

## Numerical limits

Of [16 archived OpenFOAM runs](results/), eleven met the candidate criteria. Both partition runs, the short radiator run, reference 48 and graded 38 failed. Inspect [reference 26](results/ref26.json), [38](results/ref38.json) and [48](results/ref48.json) before comparing block averages. The mesh study missed the 1 °C target (1.58 °C). [Solver](pcCaseAirflow/case8.py) · [Heat calculation](pcCaseAirflow/case8_heat.py). These summaries omit raw flux fields. CI replays 32 earlier cases separately.

Portable uses simplified shells. Contact checks against removed vendor triangles are unavailable. External pressure tables are excluded; enter your own curve or use estimates. The Windows companion uses port 17849 to coexist with the original candidate on 17848. Use JSON to transfer profiles. Physical A/B/A testing, Windows DPI testing on real displays and RTX 4070 performance remain open.
