# Poyraz Flow · Hardware Lab and reference builds

## Hardware Lab · 8.0.0-rc.9

Start with [Flagship Gaming](rc9/tour/editor.webp), try the 4000D desktop, then inspect the [vertical GPU](rc9/tour/workshop.webp). Flagship Gaming and Vertical Gallery use a 646.67 W example load. The separate `o11d` reference below uses 510 W. The network estimates do not resolve bracket airflow. Check the cable path, side panel and mounting points on the actual hardware.

Open the [live gallery](https://niqhtdevil35.github.io/airflow-studio/?lang=en) or extract the Web ZIP and open `Start.html`. Select a build below to open it in the gallery. The [profile JSON files](../studio8/profiles/) are also available separately. To open a preset locally, append its `#build/…` fragment to `Start.html?lang=en`. [Images and workshop](hardware/README.md) · [Component sources and limits](hardware/catalog.md)

| Profile | CPU · GPU | Rear RPM → 950 | Total exhaust (Portable estimate) |
|---|---|---:|---:|
| [Flagship Gaming](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/flagship/1450) | 9800X3D · RTX 5090 FE | 1450 | 81.0 → 72.8 CFM |
| [Collector Edition](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/collector/1450) | 9800X3D · Astral RTX 5090 OC | 1450 | 80.8 → 72.4 CFM |
| [Pro Workstation](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/pro/1450) | 9950X · RTX PRO 6000 Blackwell | 1450 | 80.8 → 72.4 CFM |
| [Popular Desktop](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/desktop/1450) | 9600X · Dual RTX 4060 OC | 1450 | 34.4 → 23.4 CFM |
| [Radeon Showcase](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/radeon/1450) | 9800X3D · PULSE RX 9070 XT | 1450 | 26.9 → 18.5 CFM |
| [Intel Performance](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/intel/1450) | Ultra 9 285K · RTX 5080 FE | 1450 | 81.0 → 72.8 CFM |
| [Vertical Gallery](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/vertical/1450) | 9800X3D · RTX 5090 FE · VG4v4 | 1450 | 81.0 → 72.8 CFM |
| [Airflow Lab](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/airlab/1100) | 9600X · PULSE RX 9070 XT | 1100 | 77.6 → 75.0 CFM |

The fan network uses the same case and fans for Flagship and Vertical. Their total exhaust agrees by construction. Compare local clearance in the [mount study](hardware/mounts.md). Airflow Lab keeps the forward roof slot empty to stay within ten fans.

## Reference experiments

In [RC9](rc9/release-notes.md), open the O11D reference in the first row below at 1450 RPM. Choose **Compare two layouts** to see the 950 RPM slice at the same depth.

[Open the gallery](https://niqhtdevil35.github.io/airflow-studio/?lang=en) · [Downloads](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.9) · [Türkçe](guide.md) · [Source](../studio8/)

Pick a case below. Each link opens a starting layout at its original rear fan speed. The gallery and editor use the same Portable model. The editor has additional controls for individual fans, components, loads and placement.

| Case | CPU · Graphics | Rear exhaust | Total exhaust, baseline → 950 RPM |
|---|---|---|---|
| [Lian Li O11D EVO RGB](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) | Ryzen 5 7600 · ASUS RTX 4090 | ARCTIC P12 Max | 81.0 → 72.8 CFM |
| [Corsair 4000D Airflow](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/corsair/1450) | Ryzen 7 9800X3D · MSI RTX 4070 SUPER | Noctua NF-A12x25 PWM | 67.6 → 57.5 CFM |
| [Fractal Design North](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/north/1450) | Ryzen 5 7600 · Sapphire RX 7800 XT | ARCTIC P12 PWM PST | 70.7 → 59.5 CFM |
| [NZXT H7 Flow (2024)](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/nzxt/1450) | Core i9-14900K · Gigabyte RTX 4080 SUPER | Corsair AF120 ELITE | 86.5 → 75.3 CFM |
| [Cooler Master MasterBox TD500 Mesh V2](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/masterbox/1450) | Ryzen 5 7600 · ASUS RTX 4070 | ARCTIC P12 PWM PST | 70.7 → 59.4 CFM |
| [be quiet! Pure Base 500DX](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/purebase/1450) | Ryzen 7 9800X3D · Sapphire RX 9070 XT | Noctua NF-A12x25 PWM | 67.6 → 57.5 CFM |
| [Antec Flux Pro](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/flux/1450) | Core i9-14900K · NVIDIA RTX 4070 Ti | ARCTIC P12 PWM PST | 91.3 → 79.6 CFM |
| [APNX V2](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/apnx/1100) | Ryzen 5 7600 · NVIDIA RTX 4080 SUPER | Generic 120 mm | 134.2 → 130.6 CFM |

**Read across a row.** APNX starts at 1,100 RPM; the others start at 1,450 RPM. Fan counts, components and openings vary across rows, so these figures cannot rank cases. CFM means cubic feet of air per minute. Pressure in Pa is relative to the room. Values are rounded separately. Actual flow depends on fan curves, filters and restrictions in your PC.

## A first experiment

1. Open [O11D at 1,450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450). Press the pause button to inspect the paths. Blue indicates intake; orange indicates exhaust. The animation starts paused when reduced motion is requested.
2. Use the rear fan slider or focus it and press an arrow key. Each step is 50 RPM. Choose **Try 950 RPM**. Compare rear flow (26.6 → 18.0 CFM), total exhaust (81.0 → 72.8 CFM) and case pressure (+0.24 → +0.34 Pa). The controls only change the model. They never set your physical fan speed.
3. Why do the intake and exhaust bars differ? They show the sums for the fans. Air can also cross passive openings. The pressure network balances those paths. Other fans can shift their operating point when you change one fan.
4. Use **V8 JSON** to save this variant, or copy the live gallery URL. It contains the language, preset, RPM and optional center fan setting. If you already have a draft in the editor, **Düzeni uygula** applies the selected layout. **Escape** keeps your current one.

## Does a third fan fit under the GPU?

The [O11D EVO RGB specification](https://lian-li.com/product/o11d-evo-rgb/) lists three lower mounts. Our example uses three 120 mm intakes at 1,300 RPM. Keep the rear fan at 1,450 RPM and select **Remove center fan**. Estimated total intake falls from 118.7 to 98.9 CFM. [Open the layout with two bottom fans](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450/mid-0) and select **Add center fan** to reverse the experiment.

The count shows fans in this example versus available positions at the selected diameter. Four references (O11D, H7 Flow, Flux Pro and APNX V2) and seven showcase builds offer a center control. The Flux Pro control is on the PSU shroud, where a fan can recirculate air inside the case. Other presets omit that control. Check the manufacturer's manual for included fans, bracket positions, GPU cable clearance and other restrictions. The default cable is illustrative.

**If a custom power lead blocks a fan:** open **Dijital ikiz → Kablo ve hortum**. Move the cable waypoint, select **Profile uygula**, then retry **+ Orta fanı tak**. Hiding the cable layer leaves its route unchanged. On the [LANCOOL 217](https://lian-li.com/product/lancool-217/), the shroud has three positions and comes with two fans. The [Vision-M](https://lian-li.com/product/o11-vision-m/) calls for routing above the GPU when lower fans are installed.

## Continue in the Turkish editor

| Task | Control | What to look for |
|---|---|---|
| Pick another build | **Donanım → Hazır sistemler** | Try **Fractal Design North**. **Görünüm → Ürün** hides flow overlays so you can inspect the cooler and case. |
| Compare like for like | **Katmanlar ve karşılaştırma → A’yı sakla** | Pin the camera and layout. Keep the case, load and room temperature fixed. |
| Edit one fan | **Fan düzeni → Arka → Devir sınırı → Değişiklikleri uygula** | Keep **Egzoz** (exhaust). Use **A’yı göster / B’yi göster** to compare. **Geri al** undoes a change. |
| Inspect the mount | **Görünüm → Montaj** | Select overlapping fans by their names. Check the rail and actual screw holes before installing. |
| Save a picture | **4K PNG · Ürün** or **4K PNG · Açıklamalı** | A product image has a transparent background. The annotated view includes estimates. |
| Move between devices | **Profiller → V8 JSON indir / İçe aktar** | A JSON backup travels with you. Local saves depend on your browser and origin. |

![Fractal Design North in the product view with a Radeon RX 7800 XT](media/north-3d.jpg)

## Verify the result

The [generator](../studio8/gallery/prepare.mjs) computes the sample points from [public profiles](../studio8/profiles/) after removing the vendor tables. The [offline check](../portable/check.mjs) compares the gallery to the editor at 950 RPM. [Rebuild locally](../studio8/README.md). The [6.0 experiment](lab.md) uses a different fan curve and should produce different results.

For a physical comparison, use the [three-run worksheet](measurement.md). To review convergence and grid sensitivity, open the [8.0 results table](results.md).
