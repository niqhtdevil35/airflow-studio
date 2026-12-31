# Poyraz Flow

Place fans in a 3D PC case, compare airflow layouts and see where estimates, simulations and measurements come from.

**[Try the live O11D](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450)** · **[Download RC2](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2)** · [Türkçe](README.tr.md) · [Resimli kılavuz](docs/guide.md)

![APNX V2 model in the RC8 editor, showing the side intakes, twin tower cooler and bottom fans](docs/rc8/cover.webp)

**RC8 is under review.** The live gallery and published downloads are RC2. The images here show the [RC8 candidate](docs/rc8/release-notes.md). [Watch the silent 8-second comparison](docs/rc8/compare.mp4) · [See the stills](docs/rc8/gallery.md)

## What happens when you slow down one case fan?

Open the [O11D EVO RGB](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) and choose **Try 950 RPM**. Only the rear fan setting changes. Your PC's fans keep running at their own speeds.

| Rear setting | Rear exhaust | Total fan exhaust | Case pressure | Mixed outlet |
|---|---:|---:|---:|---:|
| [1,450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) | 26.6 CFM | 81.0 CFM | +0.24 Pa | 29.6 °C |
| [950 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/950) | 18.0 CFM | 72.8 CFM | +0.34 Pa | 29.7 °C |

The rear fan loses 8.6 CFM. Higher case pressure helps the other exhaust fans, so total exhaust falls by **8.2 CFM**. These are Portable network estimates. The RC8 heat balance assumes a 22 °C room and 510 W load. A 0.1 °C difference cannot establish which setting is better for real hardware.

![Rear fan comparison with a shared speed scale at Z = 221 mm](docs/rc8/both.webp)

In RC8 restore **1450 RPM** first, then choose **Compare two layouts → Δ**. The current setting becomes A. The [difference map](docs/rc8/delta.webp) shows a drop near the rear outlet, above the graphics card. Both runs use the same XY plane, grid and 160 CPU steps. Speed is dimensionless. Grey cells are excluded from both runs. [How to read the field](docs/rc8/field.md)

## Check the fit before comparing airflow

![O11D mounting guides and fan diameters](docs/rc8/mount.webp)

Choose **Mount**, then the rear fan. Moving 20 mm off the panel blocks export. Reset it and move 20 mm along the rail instead. [See both positions](docs/rc8/repair.webp) · [Inspect the fan operating point](docs/rc8/point.webp)

On APNX V2, two fan disks overlap in a flat projection but have a 40 mm gap in the model. Inspect the [two depth planes](docs/rc8/mounts.svg) and use the 3D preview for this layout. Rail travel is unknown. The 11-fan example exceeds the manufacturer's stated 10 × 120 mm capacity. [Dimensions and limitations](docs/rc8/mechanical.md)

## What has been verified?

**11 of 16** [archived OpenFOAM runs](docs/results.md) passed. In a [fresh three-grid study](docs/rc8/foam.md), the middle grid failed the pressure check. Its GPU block average differed from the fine grid by **1.58 °C**, above the 1 °C target. These are block averages. No independent sensor comparison is available. The separate [Studio 6 archive](docs/lab.md) shows an **8.42 °C** coarse-to-fine difference.

[Convergence plot](docs/rc8/convergence.svg) · [Record a hardware trial](docs/measurement.md) · [CPU and WebGPU timings](docs/rc8/performance.md) · [Acceptance log](docs/rc8/progress.md)

## Run offline

Extract the whole archive and open `Start.html` in Chrome or Edge. The gallery is bilingual. The editor is mainly Turkish. Windows adds an optional unsigned launcher for sensor monitoring. Export **Profiller → V8 JSON indir** before switching versions.

**Published RC2:** [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Web.zip) · [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Windows.zip) · [SHA-256](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/SHA256SUMS.txt) · [Turkish PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-TR.pdf) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8.mp4)

**RC8:** [Build and test](studio8/README.md) · [Eight examples](docs/builds.md) · [22 profiles](studio8/profiles/) · [Changes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

Previously Airflow Studio. [MIT](LICENSE) covers original code. [Third-party terms and credits](NOTICE.md).
