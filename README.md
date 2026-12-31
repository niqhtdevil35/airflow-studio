# Poyraz Flow

Move fans inside a 3D PC case and compare two airflow layouts side by side, in your browser or offline.

**[Try it live](https://niqhtdevil35.github.io/airflow-studio/?lang=en)** · [Windows](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Windows.zip) · [Offline Web](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Web.zip) · [Türkçe](README.tr.md) · [Release notes](docs/rc8/release-notes.md)

![RC8: simulated airflow through an O11D EVO RGB with an RTX 5090 FE](docs/rc8/tour/hero.webp)

**Hardware Lab is available in the RC8 prerelease.** Explore eight new systems, from a compact desktop to a professional workstation. [Open the vertical GPU build](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/vertical/1450) · [Browse the builds](docs/builds.md) · [10-second tour](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8.mp4)

## What happens when you slow down one case fan?

1. Open the [O11D reference at 1450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450).
2. Choose **Try 950 RPM**. Only the simulated rear fan speed changes.
3. Compare rear exhaust with total fan exhaust in cubic feet per minute (CFM).

| Rear setting | Rear exhaust | Total fan exhaust | Case pressure | Mixed outlet |
|---|---:|---:|---:|---:|
| [1,450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) | 26.6 CFM | 81.0 CFM | +0.24 Pa | 29.6 °C |
| [950 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/950) | 18.0 CFM | 72.8 CFM | +0.34 Pa | 29.7 °C |

The rear fan loses 8.6 CFM. Higher case pressure helps the other exhaust fans, so total exhaust falls by **8.2 CFM**. These are Portable network estimates. The RC8 heat balance assumes a 22 °C room and 510 W load. A 0.1 °C difference cannot establish which setting is better for real hardware.

![Rear fan comparison at a shared depth and speed scale](docs/rc8/tour/pair.webp)

In RC8 restore **1450 RPM** first, then choose **Compare two layouts → Δ**. The current setting becomes A. The [difference map](docs/rc8/delta.webp) shows a drop near the rear outlet, above the graphics card. Both runs use the same XY plane, grid and 160 CPU steps. Speed is dimensionless. Grey cells are excluded from both runs. [How to read the field](docs/rc8/field.md)

## How much room do the GPU fans have?

![Same camera, O11D and RTX 5090 FE: horizontal and VG4v4 vertical](docs/rc8/tour/orientation.webp)

Open **GPU · Mount orientation**. On Flagship Gaming (646.67 W example load), moving the experimental bracket inward by 24 mm increases the estimated minimum glass gap from 18.16 to 42.16 mm. Tilting it 10° leaves 19.97 mm. Verify anchors and cable bends physically. Detailed CFD is disabled for these mounts.

[Editor](docs/rc8/tour/editor.webp) · [Bracket close-up](docs/rc8/tour/bracket.webp) · [Glass clearance](docs/rc8/tour/glass.webp) · [Workshop](docs/hardware/README.md) · [Manufacturer dimensions](docs/hardware/catalog.md) · [Sources](docs/hardware/sources.md)

## Check the fit before comparing airflow

![O11D mounting guides and fan diameters](docs/rc8/tour/mount.webp)

Choose **Mount**, then the rear fan. Moving 20 mm off the panel blocks CFD export. Reset it and move 20 mm along the rail instead. [Mount warning](docs/rc8/tour/limit.webp) · [Fan operating point](docs/rc8/tour/point.webp)

On APNX V2, two fan disks overlap in a flat projection but have a 40 mm gap in the model. Inspect the [two depth planes](docs/rc8/mounts.svg) and use the 3D preview for this layout. Rail travel is unknown. The 11-fan example exceeds the manufacturer's stated 10 × 120 mm capacity. [Dimensions and limitations](docs/rc8/mechanical.md)

## What has been verified?

**11 of 16** [archived OpenFOAM runs](docs/results.md) passed. In a [fresh three-grid study](docs/rc8/foam.md), the middle grid failed the pressure check. Its GPU block average differed from the fine grid by **1.58 °C**, above the 1 °C target. These are block averages. No independent sensor comparison is available. The separate [Studio 6 archive](docs/lab.md) shows an **8.42 °C** coarse-to-fine difference.

[Convergence plot](docs/rc8/convergence.svg) · [Record a hardware trial](docs/measurement.md) · [CPU and WebGPU timings](docs/rc8/performance.md) · [Acceptance log](docs/rc8/progress.md)

## Run offline

Extract the whole archive and open `Start.html` in Chrome or Edge. The gallery is bilingual. The editor is mainly Turkish. Windows adds an optional unsigned launcher for sensor monitoring. Export **Profiller → V8 JSON indir** before switching versions.

**RC8 prerelease:** [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Web.zip) · [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Windows.zip) · [SHA-256](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/SHA256SUMS.txt) · [Turkish PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-TR.pdf) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8.mp4)

**Hardware Lab:** [Build and test](studio8/README.md) · [Gallery](docs/builds.md) · [30 profiles](studio8/profiles/) · [Changes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

Previously Airflow Studio. [MIT](LICENSE) covers original code. [Third-party terms and credits](NOTICE.md).
