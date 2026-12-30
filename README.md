<h1 align="center">Poyraz Flow</h1>

<p align="center">
  <strong>Explore PC case airflow in 3D.</strong><br>
  Change one fan, see how the others respond and compare layouts from the same angle.
</p>

<p align="center">
  <a href="https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2"><img src="docs/media/preview.svg" alt="8.0 RC2 preview and release notes"></a>
  <a href="https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml"><img src="https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml/badge.svg?branch=main" alt="Studio checks on main"></a>
  <a href="NOTICE.md"><img src="docs/media/license.svg" alt="Original project code: MIT. See third-party terms."></a>
</p>

<p align="center">
  <a href="https://niqhtdevil35.github.io/airflow-studio/?lang=en"><img src="docs/media/demo.svg" alt="Open live demo"></a>
  <a href="https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Windows.zip"><img src="docs/media/windows.svg" alt="Download Windows ZIP"></a>
  <a href="https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Web.zip"><img src="docs/media/web.svg" alt="Download offline Web ZIP"></a>
</p>

<p align="center">
  <a href="docs/builds.md">Eight builds</a> ·
  <a href="https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8.mp4">76-second video</a> ·
  <a href="https://niqhtdevil35.github.io/airflow-studio/?lang=tr">Türkçe demo</a> ·
  <a href="docs/guide.md">Türkçe kılavuz</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<a href="https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/gallery.jpg">
    <img src="docs/media/rpm.gif" alt="Lian Li O11D EVO RGB: changing the rear fan from 1,450 to 950 RPM reduces estimated total exhaust from 81.0 to 72.8 CFM. Open the experiment." width="100%">
  </picture>
</a>

## What changes when you slow down one fan?

Open the [Lian Li O11D EVO RGB](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) and select **Try 950 RPM**. Blue paths show intake and orange paths show exhaust. The model estimates how all the fans respond. Your computer’s fan speeds stay unchanged.

| Rear fan speed | Rear exhaust | Total fan exhaust | Case pressure |
|---|---:|---:|---:|
| [1,450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) | 26.6 CFM | 81.0 CFM | +0.24 Pa |
| [950 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/950) | 18.0 CFM | 72.8 CFM | +0.34 Pa |

The rear fan loses 8.6 cubic feet per minute (CFM), but total fan exhaust drops by only 8.2 CFM. The higher case pressure helps the other exhaust fans move slightly more air at the same speed.

**Try a third intake.** Start with [two fans under the GPU](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450/mid-0) and select **Add center fan**. With the rear fan fixed at 1,450 RPM, estimated intake rises from **98.9 to 118.7 CFM**.

## Compare layouts in 3D

Select **Open in 3D**. In the Turkish editor, choose **Katmanlar ve karşılaştırma → A’yı sakla** to save the first layout. Edit a fan under **Fan düzeni**, then switch between **A’yı göster** and **B’yi göster** to compare from the same angle. [English walkthrough](docs/builds.md)

| <picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/product.jpg"><img src="docs/media/orbit.gif" alt="APNX V2 in the 3D product view" width="100%"></picture> | [![Fan mounts and size labels in the editor](docs/media/mount.jpg)](docs/guide.md) |
|---|---|
| **Inspect a build.** Drag to orbit the APNX V2. Export a transparent product image from the layers menu. | **Move a fan.** Switch **Görünüm** to **Montaj**. Select a slot by name and check the mount labels. |

The [gallery](docs/builds.md) includes **Lian Li, Corsair, Fractal Design, NZXT, Cooler Master, be quiet!, Antec and APNX**. Try different layouts with AMD or Intel CPUs, Radeon or GeForce cards and fans from ARCTIC, Noctua and Corsair. These are illustrative configurations. Check dimensions and clearances before buying hardware.

## Downloads · 8.0 RC2 preview

| Download | Size | What you get |
|---|---:|---|
| [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Web.zip) | 9.5 MB | Offline gallery, 3D editor, [22 editable profiles](studio8/profiles/) and Turkish PDF. |
| [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Windows.zip) | 14.5 MB | Everything in Web plus the optional, unsigned `PoyrazFlow.exe` for local sensor monitoring. |

Extract the entire ZIP and open **`Start.html`** in Chrome or Edge. The gallery supports English and Turkish. Open **`PoyrazFlow.html`** for the Turkish editor. Use **Profiller → İçe aktar** to import JSON and **V8 JSON indir** to back up your edits.

[Release notes](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2) · [SHA-256 checksums](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/SHA256SUMS.txt) · [Türkçe PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-TR.pdf) · [GitHub Packages](https://github.com/niqhtdevil35/airflow-studio/pkgs/npm/airflow-studio) · [Build and test](studio8/README.md)

[![Poyraz Flow editor showing intake and exhaust, the hardware list and the thermal panel](docs/media/flow.jpg)](https://niqhtdevil35.github.io/airflow-studio/PoyrazFlow.html#build/o11d/950)

## How far can you trust the numbers?

The gallery uses 228 precomputed points from the same pressure network as the editor: 19 speeds for eight builds and four center fan variants. The paths illustrate direction. Portable simplifies case geometry and uses estimated or user-entered fan curves. Changing RPM runs the quick model in the editor. A fresh OpenFOAM solve is a separate experiment.

**11 of 16** archived 8.0 runs met the numerical criteria. The mesh study missed the 1 °C target at **1.58 °C**. Physical A/B/A validation is still open. [Results and limitations](studio8/README.md#numerical-limits) · [All 16 summaries](studio8/results/)

<details>
<summary>Airflow Studio 6.0 archive · Why do two converged simulations disagree by 8.42 °C?</summary>

The [original 6.0 release](studio6/) uses the same nine fan flows, inlet temperature and 510 W heat load across four grids. Both extremes pass the residual check. Changing resolution changes how the cooler and surrounding air are represented. A GPU block average and a chip sensor are different quantities.

[![Four thermal slices on a shared scale. Grids 26, 36, 38 and 48 give GPU block averages of 49.36, 53.75, 53.37 and 57.78 °C. Grid 36 fails the residual check.](docs/mesh-study.svg)](docs/lab.md)

Run `python examples/mesh_study.py --check` in a checkout with Python 3.12. The [script](examples/mesh_study.py) checks six residual histories over the final 200 iterations. [Reproduce the experiments](docs/lab.md) · [Türkçe 6.0](docs/TR.md) · [Original interface](docs/airflow-studio-demo.png) · [Engineering report](studio6/Airflow_Studio_6_Dogrulama.pdf)

</details>

## Help improve Poyraz Flow

[Contributing](CONTRIBUTING.md) · [Discussions](https://github.com/niqhtdevil35/airflow-studio/discussions) · [Report a bug](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) · [Share an experiment](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=experiment.yml) · [Security](SECURITY.md)

Try a build on your machine and tell us the first step that felt unclear. To add a layout, start with the [preset list](studio8/gallery/models.json) and [profile generator checks](studio8/gallery/prepare.mjs). For numerical changes, see the [model](studio8/pcCaseAirflow/studio/engine.js) and [browser regression tests](portable/check.mjs). English and Turkish contributions are welcome.

Poyraz Flow was previously named Airflow Studio. Existing repository links and the package name remain valid. [MIT](LICENSE) covers original project-authored source only. Third-party material has separate terms. [Attribution and redistribution limits](NOTICE.md)
