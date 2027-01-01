# Poyraz Flow 8.0.0-rc.9 · Fan mounting surfaces

![Flagship Gaming with airflow paths](tour/hero.webp)

Open [O11D with three bottom fans](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450) and choose **Remove center fan**. The empty slot now exposes the shared panel. The old drawing put a raised block under each fan and could leave gaps between the frame and the case. The gallery, editor and [Turkish guide](../guide.md) show the corrected geometry.

The fix uses the mounting planes already stored in the model. It leaves fan centers, airflow inputs, saved profiles and the source STEP surfaces unchanged. Ten new [regression tests](../../studio8/pcCaseAirflow/studio/regression.test.js) cover contact, clearance and screw holes. The O11D rear fan also stays supported when moved 20 mm up or down. These are software checks. Verify screw positions, clearance and cable bends on the actual case.

## Try it offline

Extract the entire Windows or Web ZIP into a new folder and open `Start.html`. Both include 30 profiles, notices and the Turkish PDF. The optional Windows launcher is unsigned. Compare the archive's SHA-256 with `SHA256SUMS.txt` from the same release. The gallery links directly to that file.

Keep your old folder. Export **Profiller → V8 JSON indir** before switching. **Profiller → İçe aktar** replaces the current layout immediately. Open a copy and check fan directions, speeds, positions and power. To go back, open [RC8](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.8) in its own folder with your original backup.

[RC9 downloads and checksums](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.9) · [Montaj testleri ve dağıtım kontrolleri](validation.md)

## Limits

The [O11D experiment](../builds.md) uses 510 W. The cover shows Flagship Gaming at 646.67 W. The network estimates and dimensionless flow slices have no independent sensor validation. Bracket-mounted GPUs still disable detailed CFD. The [RC8 grid study](../rc8/foam.md) missed its 1 °C target (1.58 °C). RC9 adds no new OpenFOAM solution.

## Türkçe

O11D örneğinde **Orta fanı çıkar** seçeneğini kullanın. Alt fanların ayrı yükseltileri kaldırıldı; boş yuvada ortak montaj paneli görünür. Fan merkezleri ve çözüm girdileri aynı kaldı. Eski klasörünüzü ve V8 JSON yedeğinizi koruyun. Paketi ayrı bir klasöre çıkarın. İçe aktarma mevcut düzeni hemen değiştirir. [Resimli kılavuz](../guide.md) · [GPU montaj atölyesi](../hardware/README.md)
