# Poyraz Flow

**Explore PC case airflow in 3D.** Pick a PC, slow down one fan and see how the other fans respond. Save a layout, compare two designs from the same angle, or export a 4K render.

**[Try the live demo](https://niqhtdevil35.github.io/airflow-studio/?lang=en)** · **[Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Windows.zip)** · **[Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Web.zip)** · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8.mp4) · [Türkçe kılavuz](docs/guide.md) · [PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-TR.pdf)

<a href="https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/gallery.jpg">
    <img src="docs/media/rpm.gif" alt="Lian Li O11D EVO RGB: changing the rear fan from 1,450 to 950 RPM reduces estimated total exhaust from 81.0 to 72.8 CFM. Open the experiment." width="100%">
  </picture>
</a>

## Try one change

1. Open the [O11D EVO RGB](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450). Follow the blue intake and orange exhaust paths. Select **Try 950 RPM**.
2. Watch **Rear fan** fall from **26.6 to 18.0 CFM**. Total exhaust falls from **81.0 to 72.8 CFM**. Why the difference? The case pressure changes, so the other exhaust fans move slightly more air at the same speed.
3. Choose **Open in 3D**. In the Turkish editor, use **Katmanlar ve karşılaştırma → A’yı sakla** to pin a layout. Edit a fan under **Fan düzeni**. Use **A’yı göster** and **B’yi göster** to compare. [English walkthrough and all eight builds](docs/builds.md)

**What does one extra intake do?** Open the [two-fan layout](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450/mid-0) and select **Add center fan**. At the same rear RPM, estimated intake rises from **98.9 to 118.7 CFM**. The gallery shows how many lower mounts are occupied in each example.

| <picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/product.jpg"><img src="docs/media/orbit.gif" alt="APNX V2 in the 3D product view" width="100%"></picture> | [![Fan mounts and size labels in the editor](docs/media/mount.jpg)](docs/guide.md) |
|---|---|
| **Inspect a build.** Drag to orbit the APNX V2. Export a transparent product image from the layers menu. | **Move a fan.** Switch **Görünüm** to **Montaj**. Select a slot by name and check the mount labels. |

The [gallery](docs/builds.md) includes **Lian Li, Corsair, Fractal Design, NZXT, Cooler Master, be quiet!, Antec and APNX**. Try different layouts with AMD or Intel CPUs, Radeon or GeForce cards and fans from ARCTIC, Noctua and Corsair. These are illustrative configurations. Check dimensions and clearances before buying hardware.

## Run offline · 8.0.0-rc.2

Extract the entire ZIP. Open **`Start.html`** in Chrome or Edge for the English/Turkish gallery, or **`PoyrazFlow.html`** for the Turkish editor. Both ZIPs include [22 editable profiles](studio8/profiles/) and an illustrated Turkish PDF. Use **Profiller → İçe aktar** to import JSON and **V8 JSON indir** to back up your edits.

Windows adds the optional, unsigned `PoyrazFlow.exe` for local sensor monitoring. The HTML works independently. [Release notes and SHA-256](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2) · [GitHub Packages](https://github.com/niqhtdevil35/airflow-studio/pkgs/npm/airflow-studio) · [Build and test](studio8/README.md)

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

[![Studio checks](https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/niqhtdevil35/airflow-studio/actions/workflows/checks.yml) · [Contributing](CONTRIBUTING.md) · [Discussions](https://github.com/niqhtdevil35/airflow-studio/discussions) · [Report a bug](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) · [Share an experiment](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=experiment.yml) · [Security](SECURITY.md)

Try a build on your machine and tell us the first step that felt unclear. To add a layout, start with the [preset list](studio8/gallery/models.json) and [profile generator checks](studio8/gallery/prepare.mjs). For numerical changes, see the [model](studio8/pcCaseAirflow/studio/engine.js) and [browser regression tests](portable/check.mjs). English and Turkish contributions are welcome.

Poyraz Flow was previously named Airflow Studio. Existing repository links and the package name remain valid. [MIT](LICENSE) covers original project-authored source only. Third-party material has separate terms. [Attribution and redistribution limits](NOTICE.md)
