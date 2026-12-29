# Airflow Studio

[![Studio checks](https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml) · [Türkçe rehber](docs/TR.md) · [First experiment](docs/lab.md) · [Contribute](CONTRIBUTING.md) · [Discussions](https://github.com/niqhtdevil35/airflow-studio/discussions)

**Explore PC cooling offline, then check the numbers yourself.** Change a fan in a 3D build, inspect how the other fans respond, and replay the thermal calculation behind a published OpenFOAM case. The browser app runs locally with a Turkish interface. This guide includes the Turkish control names.

[![Airflow Studio 6.0: a Jonsbo Z20 configuration with fan controls, illustrative airflow paths and thermal estimates](airflow-studio-demo.png)](airflow-studio-demo.png)

## Try it in your browser

1. **[Download the standalone HTML](https://raw.githubusercontent.com/niqhtdevil35/airflow-studio/main/pc_airflow_studio.html)** and save it as `pc_airflow_studio.html`. If you see source text, use **Save As**. Open the saved file in Chrome or Edge. No server, account or build step is required.
2. Save your current layout. Download the [O11D + RTX 4090 reference JSON](O11D_RTX4090_Studio6.json) using **Download raw file**. Choose **Profiller → İçe aktar** (Profiles → Import) and select `O11D_RTX4090_Studio6.json`. The built-in **Örnek sistem** button loads an older profile with different results.
3. Under **Fan düzeni** (Fan layout), select **Arka** (Rear). Keep **Egzoz** (Exhaust) and lower the fan from **1,450 to 950 RPM**. What happens to total exhaust? [Check your prediction](docs/lab.md).

For live hardware queries on Windows, see the [desktop companion](AirflowStudio.exe) and [integrity checks](CONTRIBUTING.md). The browser experiment works without the executable.

| Explore | What you can learn |
|---|---|
| [14 example builds](Airflow_Studio_6_Profiller/README.md) · [case gallery](Airflow_Studio_6_Kasalar.jpg) · [GPU gallery](Airflow_Studio_6_Ekran_Kartlari.jpg) | Compare layouts, keep power and room temperature fixed, and save a profile to repeat the comparison. |
| [Hardware sources](pcCaseAirflow/studio/Database/README.md) · [geometry checks](pcCaseAirflow/validation/CAD6.md) | Trace 23,978 selectable records to their sources. Variants and templates are included. Only 14 case assemblies use STEP-derived geometry. |
| [Simulation methods](pcCaseAirflow/validation/README.md) · [engineering report](Airflow_Studio_6_Dogrulama.pdf) | Distinguish quick estimates, dimensionless 3D previews, archived CFD results and physical measurements. |

## How can two converged simulations disagree by 8.42 °C?

The same nine fan flows, inlet temperature and 510 W heat load were used on four grids. The coarsest and finest runs both passed the residual test. Their mean GPU **block** temperatures still differ by **8.42 °C**. A small residual tells us how well the equations were solved on a particular grid. Changing that grid can change how the model represents the cooler and surrounding air.

[![Four thermal slices with a shared color scale. Grids 26, 36, 38 and 48 give GPU block averages of 49.36, 53.75, 53.37 and 57.78 degrees Celsius. Grid 36 fails the residual check.](docs/mesh-study.svg)](docs/lab.md)

**Reproduce the figure** from a checkout with Python 3.12 and the standard library:

```sh
python examples/mesh_study.py --check
```

The [script](examples/mesh_study.py) reads the archived slices and checks all six residual histories over the final 200 iterations. The [lab](docs/lab.md) shows how to recalculate temperatures from the saved fluxes without installing OpenFOAM. Editing a profile does not start a new CFD run.

> **Scope of Studio 6.0:** Use the estimates to investigate a design. Check mechanical fit against manufacturer drawings and verify temperatures on hardware. The main scene uses illustrative streamlines. A block average and a GPU junction sensor measure different quantities.

## Find your way through the source

| Question | Start here |
|---|---|
| How does RPM affect the other fans? | [Runnable example](examples/rear-fan.mjs) → [fan curves and pressure balance](pcCaseAirflow/studio/engine.js) |
| Where is the scene assembled? | [Layout](pcCaseAirflow/studio/design.js) → [Three.js view](pcCaseAirflow/studio/view.js) → [3D preview](pcCaseAirflow/studio/volume.js) |
| When can a reference result be reused? | [Input comparison](pcCaseAirflow/studio/case-input.js) → [box model](pcCaseAirflow/case6.py) → [thermal replay](pcCaseAirflow/case6_heat.py) |
| How do I verify a change? | [Contributor setup](CONTRIBUTING.md) → [CI workflow](.github/workflows/checks.yml) → [test suite](pcCaseAirflow/tests/) |

## Help improve the next comparison

Try the [two experiments](docs/lab.md) and tell us where the explanation breaks down. A small, reproducible report with the profile, changed setting, units and observed result is valuable. English and Turkish are welcome.

[Report a bug](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) · [Share a numerical comparison](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=experiment.yml) · [Contribution guide](CONTRIBUTING.md)

**License:** [MIT](LICENSE) covers original project-authored source code only. Data, models and bundled components have separate terms. Redistribution rights for the STEP-derived models remain unverified. Read the [attribution and scope notes](NOTICE.md) before repackaging.
