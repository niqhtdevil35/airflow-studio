# Poyraz Flow 8 · OpenFOAM results

[Live experiment](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) · [Source and build instructions](../studio8/README.md) · [Hardware worksheet / Türkçe](measurement.md)

**11 of 16 runs passed the numerical checks.** Five missed the convergence threshold. Select a run to read its archived JSON, including the residuals and mass balance. A dash means the summary has no GPU block temperature.

## What changes with a finer grid?

This page records the RC2 archive. The [new RC8 runs and controls](rc8/foam.md) have separate input checks and acceptance results.

The graded grid study gave **56.45 °C** at grid 38 and **58.03 °C** at grid 48. The difference was **1.58 °C**, above the 1 °C target. Grid 38 also failed the residual check. These results leave grid independence unresolved.

| Run | Grid | Iterations | GPU block °C | Numerical check |
|---|---:|---:|---:|---|
| [ref26](../studio8/results/ref26.json) | 26 | 4500 | 49.41 | Pass |
| [ref38](../studio8/results/ref38.json) | 38 | 4500 | 53.47 | Pass |
| [ref48](../studio8/results/ref48.json) | 48 | 4500 | 57.82 | **Fail** |
| [graded26](../studio8/results/graded26.json) | 26 | 4500 | 50.45 | Pass |
| [graded38](../studio8/results/graded38.json) | 38 | 4500 | 56.45 | **Fail** |
| [graded48](../studio8/results/graded48.json) | 48 | 4500 | 58.03 | Pass |

## Does running longer help?

The radiator case passed after 4,500 iterations. The partition case still failed at the same iteration count. A longer run alone cannot establish convergence.

| Run | Grid | Iterations | GPU block °C | Numerical check |
|---|---:|---:|---:|---|
| [radiator](../studio8/results/radiator.json) | 26 | 1800 | 22.37 | **Fail** |
| [radiator-long](../studio8/results/radiator-long.json) | 26 | 4500 | 22.37 | Pass |
| [partition](../studio8/results/partition.json) | 24 | 900 | — | **Fail** |
| [partition-long](../studio8/results/partition-long.json) | 24 | 4500 | — | **Fail** |

## Fan and duct experiments

The disk cases model two rear fan positions. The duct cases isolate changes in resistance or fan arrangement. Compare results within each setup: loads and geometry vary between groups.

| Run | Grid | Iterations | GPU block °C | Numerical check |
|---|---:|---:|---:|---|
| [disk0](../studio8/results/disk0.json) | 38 | 4500 | 53.79 | Pass |
| [disk20](../studio8/results/disk20.json) | 38 | 4500 | 54.56 | Pass |
| [channel](../studio8/results/channel.json) | 24 | 600 | — | Pass |
| [filter](../studio8/results/filter.json) | 24 | 600 | — | Pass |
| [parallel](../studio8/results/parallel.json) | 24 | 600 | — | Pass |
| [series](../studio8/results/series.json) | 24 | 600 | — | Pass |

## How to check the numbers

The [flow solver](../studio8/pcCaseAirflow/case8.py) checks the maximum initial residual for pressure, three velocity components, k and omega over the last 200 iterations. Every peak must be below `1e-5`. The [summary calculation](../studio8/pcCaseAirflow/case8_heat.py) also requires a successful mesh check, mass error ≤ 0.1% and heat error ≤ 1% when applicable.

Run `python examples/check_docs.py` from a [configured checkout](../CONTRIBUTING.md) to compare these tables with the public summaries. The 8.0 summaries omit raw fluxes. For a thermal replay using published fields, follow the [6.0 lab](lab.md). The browser uses a separate pressure network for quick estimates. Hardware validation remains open.
