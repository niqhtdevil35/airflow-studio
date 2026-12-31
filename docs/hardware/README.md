# Hardware Lab · GPU montaj atölyesi / GPU workshop

![O11D EVO RGB · RTX 5090 Founders Edition](images/cover.webp)

**RC9 · Hardware Lab.** [Kurulum / Build](../../studio8/README.md) · [8 vitrin sistemi + 8 referans / Builds](../builds.md) · [Parçalar / Parts](catalog.md) · [Kit ölçüleri / Dimensions](mounts.md) · [Kaynaklar ve yöntemler / Sources and methods](sources.md)

## İlk deneme

1. Portable klasöründe `Start.html` → **Flagship Gaming** → **3B stüdyoda aç**. Editörün temiz başlangıcı da bu profildir. Eski oturumunuz varsa önce **Profiller → V8 JSON indir** ile yedekleyin. **Yeni vitrin profilini aç** ayrı bir seçimdir. Bağlantı açmak saklı taslağı değiştirmez.
2. **GPU · Montaj biçimi** içinde A yataydır. B, C ve D aynı deneysel braketi kullanır. Gerçek kit için **Braket seç → VG4v4**. Yüksekliği 10,16 mm ve sonra 20,32 mm yapın. Bu profilde ikinci konum hortuma çarpar. **Yakın ayarı önizle** ile 10,16 mm'ye dönün. Öneri, denenen konumlar arasından seçilir.
3. **Arka yüz** riseri gösterir. Kesitte turkuaz çizgi emiş yüzü, dik çizgi cam, sarı ölçü en dar aralıktır. Cam açıkken uzaklık tanımsızdır. **Uygula** seçilene kadar taslak değişmez. **Geri al / Yinele** ile geçiş yapın. V8 JSON dışa aktarımı kit ve konumu korur.
4. **Uygun** yalnız modellenen sınırları kapsar. **Mekanik olarak engelli** konumda uygulama ve hesap kapanır. **Hava girişi kısıtlı**, **Ölçü eksik** ve **Çözücü desteklemiyor** birlikte görülebilir. Bir öneriyi gerçek montajdan önce kart, kablo ve kit kılavuzlarıyla kontrol edin.

## Try it in English

Open `Start.html`, switch to **EN**, select **Flagship Gaming** and **Open in 3D**. Back up any existing draft as V8 JSON. In **GPU · Mount orientation**, compare A–D or choose **VG4v4**. Try 20.32 mm: the hose interferes. **Preview nearby setting** returns to 10.16 mm. **Rear view** shows the riser. The yellow dimension runs from the closest intake point to the glass. **Apply** commits the preview; undo and redo restore the pose. Save and reopen V8 JSON to keep the bracket settings.

Fit covers the modeled bounds only. A blocked pose cannot be applied. Intake restriction, missing measurements and unavailable CFD are separate findings. Check the physical anchor, I/O access and cable bend before installation. SUP01 keeps its dedicated front mount. Legacy vertical drafts keep their original geometry and unknown kit identity.

![Yatay ve VG4v4 · horizontal and vertical](images/pair.webp)

## Aynı donanımda dört konum / Four poses, same hardware

`node tools/lab.mjs compare-gpu-mounts flagship` · O11D EVO RGB, RTX 5090 FE, Ryzen 7 9800X3D, 22 °C, oyun, 85 / 472 W CPU / GPU, filtre 20, arka / üst / taban / yan 1450 / 1200 / 1300 / 1100 RPM. Kapalı cam, yükseklik 0 mm. Ağ hesabı deterministiktir; uzaysal ızgara kullanılmaz.

| Poz / pose | Cam min / tipik (mm) | Serbest giriş | Taban / yan örtüşme | Riser (mm) | Yerel besleme (CFM) |
|---|---:|---:|---:|---:|---:|
| A · yatay / horizontal | — | — | — | — | 65,32¹ |
| B · 0 mm, 0° | 18,16 / 18,16 | %61,28 | %10,42 / %2,60 | 155,91 | 20,42 |
| C · 24 mm, 0° | 42,16 / 42,16 | %100 | %28,65 / %2,60 | 138,08 | 38,63 |
| D · 24 mm, 10° | 19,97 / 30,26 | %100 | %28,65 / %2,60 | 136,86 | 38,12 |

¹ A kart zarfını, B–D fan ağızlarını örnekler. A ile B farkı yalnız montaja atfedilemez. Tümünde Portable tahmini **81,02 CFM egzoz, +0,238 Pa, 646,67 W**. Sabit devirli kasa ağı iç engelleri çözmez; serbest kesit yerel beslemeye bir kez girer. C'den D'ye eğim en dar noktayı kenara taşır. Çevreden toplam besleme alanı yeterli kalabilir. Bu oran bir basınç veya sıcaklık ölçümü değildir.

The case network gives the same exhaust, pressure and heat for all four poses. Local supply uses a card envelope in A and intake apertures in B–D. Compare B–D directly. No measured temperature advantage or detailed bracket CFD is available. [Model and limits](mounts.md)

| Braket / bracket | Riser · arka yüz / rear view |
|---|---|
| ![Taşıyıcı ve PCIe](images/bracket.webp) | ![Riser](images/riser.webp) |
| **Cam kesiti / glass section** | **Emiş yönü / intake direction** |
| ![10° cam kesiti](images/tilt.webp) | ![Montaj cetveli](images/glass.webp) |

## Kasa × kart × kit / Fit matrix

`check-gpu-mount` çıktısında `current` satırını hariç tutun. `flagship` ve `vertical` aynı parçaları kullanır. **19 ayrı dikey deneme: 13 açık (`UNKNOWN`), 6 engelli (`FAIL`), 0 fiziksel onay.** Her iki FE için ilk dört satır ayrı ayrı sayılır. Deneysel satırlarda konum 0 mm / 0°. Tüm braketlerde ayrıntılı CFD kapalıdır.

| Kasa | GPU | Kit | Açık / engelli | Sınır veya bulgu |
|---|---|---|---:|---|
| O11D EVO RGB | 5090 FE, 5080 FE | VG4v4 | 4 / 2 | 0 ve 10,16 mm açık; 20,32 mm `GPU_HOSE` |
| O11D EVO RGB | 5090 FE, 5080 FE | VG4-4-V2 | 2 / 0 | Sabit; 200 mm Gen4 |
| O11D EVO RGB | 5090 FE, 5080 FE | Cooler Master V3 | 2 / 2 | Deneysel eşleşme; 0 mm açık, 30 mm `GPU_CABLE` |
| O11D EVO RGB | 5090 FE, 5080 FE | Deneysel | 2 / 0 | Giriş kısıtlı |
| O11 Dynamic EVO XL | RTX PRO 6000 | Deneysel | 1 / 0 | İki yuva temsili; giriş kısıtlı |
| O11 Dynamic EVO XL | Astral 5090 OC | Deneysel | 0 / 1 | `GPU_BOUNDARY` |
| 4000D Airflow | Dual 4060 OC | Deneysel | 1 / 0 | Giriş kısıtlı |
| LANCOOL 217 | PULSE 9070 XT | Deneysel | 0 / 1 | `GPU_COLLISION` |
| APNX V2 | PULSE 9070 XT | Deneysel | 1 / 0 | Giriş kısıtlı |
| SUP01 | Ön kart | Arka kit yok | — | Özel ön montaj korunur |

LIAN LI kasa listesi, kart ve hortum uyumunu garanti etmez. Gerçek ankraj ve menteşe koordinatları eksik olduğu için markalı kitlerde sayısal eğim kapalıdır. Deneysel braketin ekseni ve hareket alanı bir model varsayımıdır. Üreticiye ait olmayan geometriler [ayrıca belirtilmiştir](mounts.md).

## Galeri / Gallery

| Premium · [Collector Edition](images/collector.webp) | [Popular Desktop](images/desktop.webp) |
|---|---|
| ![Astral RTX 5090 OC](images/collector.webp) | ![Dual RTX 4060 OC](images/desktop.webp) |

[Flagship Gaming](images/flagship.webp) · [Pro Workstation](images/pro.webp) · [Radeon Showcase](images/radeon.webp) · [Intel Performance](images/intel.webp) · [Vertical Gallery](images/vertical.webp) · [Airflow Lab](images/airlab.webp) · [Atölye / Workshop](images/workshop.webp) · [10°](images/angled.webp)

2560 × 1440 · Chrome, seed 771992. Ürünler uygulamanın parametrik 3B sahnesinden alınmıştır. Kablo geçişleri, küçük bağlantılar ve yüzeyler temsilidir. [Önceki RC8 kadrajları](../rc8/gallery.md) ve performans ortamı RC8-A ayrı tutulur. Yeni açılışta 8 vitrin + 8 referans, toplam 30 profil ve 513 RPM örneği bulunur. Hardware Lab öncesindeki paket 8 örnek, 22 profil ve 228 RPM noktası içeriyordu. Eski kimlikler katalog araması, favoriler ve kayıtlı profiller için korunur. Ekran kartı sürücüsü varsayılanı belirlemez.

## Yerel araçlar / Local commands

Depo kökünden çalıştırın. Aynı adlar OpenCode içinde `/` ile çağrılabilir. Proje eklentisi yalnız istek üzerine yerel CLI'yı çalıştırır. `refresh-hardware` teklif edilen yerel farkı gösterir. [Aylık kaynak incelemesi](sources.md) ayrıdır. Otomatik ağ isteği veya yayın yoktur.

```sh
node tools/lab.mjs research-hardware "filtre ve fan sesi"
node tools/lab.mjs refresh-hardware
node tools/lab.mjs audit-showcase
node tools/lab.mjs check-gpu-mount vertical
node tools/lab.mjs compare-gpu-mounts flagship
node tools/lab.mjs capture-showcase
```

Capture requires Chrome, the [Portable dependencies](../../portable/README.md) and a matching build in `dist`. Originals go to `out/showcase`. Review before running `python -B portable/lab-images.py out/showcase` to replace the gallery. The app contains five original guidance notes; the [index](evidence.json) includes twelve links. No publisher measurements changed solver coefficients. [Verification log](progress.md)
