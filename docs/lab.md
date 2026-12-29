# Two experiments with the same PC

[Overview](../README.md) · [Türkçe](TR.md) · [Setup and tests](../CONTRIBUTING.md)

The [O11D profile](../studio6/O11D_RTX4090_Studio6.json) describes an editable build. The [solver input](../studio6/pcCaseAirflow/validation/long6-26/input.json) records the resulting boundary conditions. Run the commands below from the repository root. If the starting exhaust reads about 80.08 CFM, check whether you opened the older built-in example. Import the file ending in `_Studio6.json` to reproduce this table.

## 1. Reduce rear fan speed by 500 RPM

**Prediction:** If every other fan stays at the same RPM, will its airflow stay the same too?

With Node.js 24 and npm installed:

```sh
npm ci --prefix studio6/pcCaseAirflow/studio
node examples/rear-fan.mjs
```

| Rear setting | Rear flow | All exhaust fans | Input matches archived case |
|---|---:|---:|---|
| 1,450 RPM | 28.51 CFM | 79.21 CFM | Yes |
| 950 RPM | 19.09 CFM | 70.17 CFM | No |

The other exhaust fans together move about 50.70 CFM in the first run and 51.08 CFM in the second. The [quick model](../studio6/pcCaseAirflow/studio/engine.js) solves for a common case pressure. Moving the rear fan to a different point on its pressure–flow curve changes the pressure seen by the other fans. The calculation does not control real hardware.

The [example](../examples/rear-fan.mjs) clones the profile for each run. It checks the exported input using the [same comparison](../studio6/pcCaseAirflow/studio/case-input.js) as Studio. The reference flow field is no longer applicable at 950 RPM. **Try it:** change `run(950)` to `run(1100)` in a copy alongside the original. Predict the direction of the change before running it.

## 2. Hold the input fixed and change the grid

Return to the **original** fan settings. Each archive has the same nine fixed fan flows, 22.13383 °C inlet and heat sources: GPU 369 W, CPU 65 W, board 25 W, PSU 51 W. The solver uses simplified volumes. Airflow was solved with OpenFOAM 1912 `simpleFoam` and k–ω SST; the thermal step holds this flow fixed.

```sh
python examples/mesh_study.py --check
```

![Thermal slices from the four archived runs](mesh-study.svg)

| Grid | Fluid cells | Peak initial residual, last 200 | Residual test | GPU block mean |
|---|---:|---:|---|---:|
| [26](../studio6/pcCaseAirflow/validation/long6-26/result.json) | 9,418 | 1.37e−8 | Pass | 49.36 °C |
| [36](../studio6/pcCaseAirflow/validation/long6-36/result.json) | 24,481 | 6.95e−5 | Fail | 53.75 °C |
| [38](../studio6/pcCaseAirflow/validation/long6-38/result.json) | 28,622 | 5.41e−6 | Pass | 53.37 °C |
| [48](../studio6/pcCaseAirflow/validation/long6-48/result.json) | 57,777 | 3.63e−6 | Pass | 57.78 °C |

The figure uses the saved XY plane at index `floor(0.63 × Nz)` in each grid. Its physical depth varies with cell size. The common color scale clips at 22 and 62 °C. The printed mean comes from the full GPU block. Grid numbers are resolution parameters, not total cell counts.

**Check the failure yourself.** Download the [grid 36 history](../studio6/pcCaseAirflow/validation/long6-36/residuals.csv). Take iterations 4,301–4,500 inclusive, and find the maximum across `p, Ux, Uy, Uz, k, omega`. All 1,200 values must be strictly below `1e-5`. Looking only at iteration 4,500 could hide an earlier spike.

The fine grid differs from the coarse grid by **8.42 °C**. Even grids 38 and 48 differ by about 4.42 °C using unrounded values. Residual convergence alone cannot establish grid independence or agreement with a physical sensor. The [full report](../studio6/pcCaseAirflow/validation/SONUCLAR.md) also varies solver relaxation and iteration count.

## Replay the heat calculation

Use a Python 3.12 virtual environment with the [test dependencies](../examples/requirements.txt). The first replay checks one case; the second checks all 32 saved flux archives.

```sh
python -m pip install -r examples/requirements.txt
python studio6/pcCaseAirflow/case6_heat.py --replay studio6/pcCaseAirflow/validation/long6-26
python examples/replay_all.py
```

Replay verifies the decompressed solver log and flux hashes, recomputes temperatures, then compares the saved summary and slice. To solve a different flow field, follow the [OpenFOAM instructions](../studio6/pcCaseAirflow/validation/README.md) and use a fresh output directory. Preserve the original archive for comparison.
