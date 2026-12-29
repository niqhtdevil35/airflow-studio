# Airflow Studio 8.0 RC

[![Studio checks](https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml) · [Türkçe kullanım kılavuzu](docs/guide.md) · [Video · MP4](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.1/Airflow-Studio-8.mp4) · [Build from source](studio8/) · [Discussions](https://github.com/niqhtdevil35/airflow-studio/discussions)

**What changes when one fan slows down?** Open a PC build in 3D, move a fan along its rail, and compare two layouts from the same camera angle. Save your work as a profile or export a 4K image. The app runs offline with a Turkish interface.

| Download Portable · 8.0.0-rc.1 | What to open |
|---|---|
| **[Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.1/Airflow-Studio-8-Windows.zip)** | Extract and launch `AirflowStudio.exe` for local monitoring, or use the included HTML. The optional executable is unsigned. |
| **[Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.1/Airflow-Studio-8-Web.zip)** | Extract and open `AirflowStudio.html` in Chrome or Edge. No installation or server required. |
| [Illustrated PDF · TR](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.1/Airflow-Studio-8-TR.pdf) · [Release notes and checksums](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.1) | Both ZIPs include the PDF and [16 editable profiles](studio8/profiles/). Choose the named ZIP for the ready-to-run app. |

[![Airflow Studio 8 Portable: 3D case, fan controls and model estimates](docs/media/product.jpg)](docs/guide.md)

## From a case layout to a comparison

| [![Rotating APNX case from the running application](docs/media/orbit.gif)](docs/guide.md) | [![Rear fan controls set to 950 RPM](docs/media/fan.jpg)](docs/guide.md) |
|---|---|
| **Inspect the build.** Select **APNX V2 · örnek düzen**. Switch **Görünüm** to **Ürün** (Product) and drag to orbit. Choose **Montaj** (Mount) to place fans. | **Change one input.** Use **Profiller → İçe aktar** to load `profiles/o11d.json`. Choose **Arka** (Rear), adjust **Devir sınırı** from 1,450 to 950 RPM and apply. |

1. Before editing, expand **Katmanlar ve karşılaştırma** and click **A’yı sakla** to store a baseline. Keep power and room temperature fixed.
2. After applying the edit, toggle **A’yı göster**. Check the other fans too: pressure changes can shift their operating points.
3. Save with **Profiller → V8 JSON indir**. Export a clean product shot or an annotated 4K PNG from the comparison menu.

**Release candidate.** Portable uses simplified case shells and estimated or user-entered fan curves. Vendor STEP surfaces, checks against those surfaces and external fan test tables are excluded. Hardware monitoring uses HWiNFO shared memory or LibreHardwareMonitor on Windows. [8.0 source and validation limits](studio8/README.md) · [16 numerical summaries](studio8/results/) · [Report a problem](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml)

## Explore the original 6.0 experiments

The [archived 6.0 delivery](studio6/) keeps its original catalogue, [14 builds](studio6/Airflow_Studio_6_Profiller/README.md), [engineering report](studio6/Airflow_Studio_6_Dogrulama.pdf) and [hardware sources](studio6/pcCaseAirflow/studio/Database/README.md) together. Its numerical examples use the original inputs. [Türkçe 6.0](docs/TR.md) · [Run both experiments](docs/lab.md) · [Original interface](docs/airflow-studio-demo.png)

## Studio 6 lab · How can two converged simulations disagree by 8.42 °C?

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
| How does RPM affect the other fans? | [Runnable example](examples/rear-fan.mjs) → [fan curves and pressure balance](studio6/pcCaseAirflow/studio/engine.js) |
| Where is the scene assembled? | [Layout](studio6/pcCaseAirflow/studio/design.js) → [Three.js view](studio6/pcCaseAirflow/studio/view.js) → [3D preview](studio6/pcCaseAirflow/studio/volume.js) |
| When can a reference result be reused? | [Input comparison](studio6/pcCaseAirflow/studio/case-input.js) → [box model](studio6/pcCaseAirflow/case6.py) → [thermal replay](studio6/pcCaseAirflow/case6_heat.py) |
| How do I verify a change? | [Contributor setup](CONTRIBUTING.md) → [CI workflow](.github/workflows/checks.yml) → [test suite](studio6/pcCaseAirflow/tests/) |

## Help improve the next comparison

Try the [two experiments](docs/lab.md) and tell us where the explanation breaks down. A small, reproducible report with the profile, changed setting, units and observed result is valuable. English and Turkish are welcome.

[Report a bug](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) · [Share a numerical comparison](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=experiment.yml) · [Contribution guide](CONTRIBUTING.md)

**License:** [MIT](LICENSE) covers original project-authored source code only. Data, models and bundled components have separate terms. Redistribution rights for the STEP-derived models remain unverified. Read the [attribution and scope notes](NOTICE.md) before repackaging.
