# RC9 · Fan montajı ve dağıtım kontrolleri

[PR #13](https://github.com/niqhtdevil35/airflow-studio/pull/13) · [Yayın kaynağı `2100414`](https://github.com/niqhtdevil35/airflow-studio/commit/2100414d596317f56a1ccce19682938674043f31) · [Sürüm notları](release-notes.md)

## Fanın kasaya oturduğunu nasıl kontrol ettik?

[O11D örneğini iki alt fanla açın](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450/mid-0). Panel boş yuvada da devam eder. Eski çizimde O11D tabanı Y = 3 mm, montaj düzlemi Y = 35,6 mm konumundaydı. Her fana ayrı çizilen 32,6 mm yüksekliğindeki parçalar bu farkı kapatıyordu. RC9 ortak sacı modeldeki montaj düzlemine yerleştirir. Mevcut fan merkezleri ve çözüm girdileri korunur.

| Yazılım kontrolü | Beklenen ve gözlenen sonuç |
| --- | --- |
| Çerçevenin iki vida hattında toplam altı nokta | Yüzeyden 1 mm uzakta başlayan ışın ilk olarak 1 mm mesafede kasaya değmeli. Regresyon testinde mutlak hata 0,001 mm’den küçük olmalı. Katalog taramasında 2.797 kayıt içindeki 16.058 uygun yuva ve ayrı taranan 30 profilin 274 yuvasında eksik temas veya öne taşan yüzey bulunmadı. Açık kasa ve `aux` yuvaları kapsam dışı. |
| O11D arka rayı | ΔY = −20 mm ve +20 mm konumlarında vidalar taşıyıcı üzerinde kalıyor. Ray sapması 0 mm. Modeldeki 3,76 mm tahmini VRM örtüşmesi sürüyor. Fiziksel açıklık doğrulanmadı. |
| Panelden uzaklaşma | ΔX = +20 mm hem 1 mm ray hizalama sınırını (`MOUNT_RAIL_ALIGNMENT`) hem de panele dik yöndeki 0,01 mm sapma sınırını (`MOUNT_PANEL_NORMAL`) aşıyor. İki hata da (`ERROR`, `blocksCfd=true`) CFD dışa aktarımını durduruyor. [Ekranda ray uyarısı](tour/limit.webp) görülüyor. |

[Regresyon testleri](../../studio8/pcCaseAirflow/studio/regression.test.js) 30 profili, seçili kasa örneklerini ve radyatör montajlarını tekrar sınar. Sürüm hazırlığında ayrıca `library.case` listesindeki her kayıt için `selectPart(initial(), 'case', id)` ile varsayılan düzeni oluşturduk. `detail=0` düzeyinde boş yuvalar dahil her fan çerçevesinin iki vida hattında uçları ve orta noktayı kontrol ettik. Sayısal sınırlar üretici toleransı değildir. Gerçek kasa, vida yerleri ve kablo açıklığı fiziksel olarak kontrol edilmelidir.

## Tekrar ve kapsam

[Windows ve Linux](https://github.com/niqhtdevil35/airflow-studio/actions/runs/53006790531) · [Görsel testler](https://github.com/niqhtdevil35/airflow-studio/actions/runs/53006790460) · [Paketleme adımları](../releasing.md)

Windows üzerinde bağımlılıkları kurduktan sonra yeni dizinlerle çalıştırın:

```sh
python -B portable/build.py out/rc9 --windows --test
node portable/check.mjs out/rc9
node portable/check-lab.mjs out/rc9
node portable/check-pages.mjs out/rc9
node portable/visualci.mjs out/rc9 out/rc9-images chrome
```

Yayın derlemesinde Studio 8’in 176 JavaScript ve 25 Python testi geçti. Görsel test ortamı: Windows, Chrome 159, seed `771992`, DPR 1. İlk yerel `main` denemesinde 3840 × 2160 akış görünümünde dört pikselin mavi kanalı bir ton değişti. PR üzerinde de aralıklı fark görüldü. PR #13 ve yayın commit’indeki son denemelerde 19/19 PNG çifti bayt düzeyinde eşleşti. Karşılaştırma eşiği sıfır kaldı. [VisualCI karşılaştırması](https://app.visualci.com/niqhtdevil35/airflow-studio/builds/15) için insan incelemesi ayrıdır.

`python -B examples/replay_all.py` arşivdeki 32 ısıl hesabı tekrarlar. RC9 yeni bir OpenFOAM çözümü veya sensör ölçümü içermez. [RC8 ağ çalışmasında](../rc8/foam.md) GPU blok farkı 1,58 °C ile 1 °C hedefini aşmıştı.

## Dağıtım · 31 Aralık 2026

[RC9 ön sürümünden](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.9) yeniden indirilen beş dosyanın boyutları ve SHA-256 değerleri test edilen yerel kopyalarla eşleşti. Bir ZIP’i açmadan önce `Get-FileHash` veya `sha256sum` ile sonucunu aşağıdaki değerle karşılaştırabilirsiniz.

| İndirme | Bayt | SHA-256 |
| --- | ---: | --- |
| [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-Windows.zip) | 17.229.313 | `aa03dae7e6033c164975638b7034f5d1eb554ef569dbe85f29984838be4113f8` |
| [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-Web.zip) | 12.407.406 | `15e19fc5739fcf769a084413a6ab137ea86deee124e578bbba7259e668ecdbba` |
| [Türkçe PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8-TR.pdf) | 5.477.734 | `8a7e6f18c71ee32578d1a6141ebd239fe2636a9dff4b64610e6cf74d97b6751d` |
| [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/Poyraz-Flow-8.mp4) | 2.060.138 | `e02541ecdc17daeb79567f2d9c15d3f84270863d7fc5d8e222f0606c641bbeaa` |
| [SHA256SUMS.txt](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.9/SHA256SUMS.txt) | 351 | `9a55fc4a22a0dd9dc11b6a54a7a3baa90c3e7f861e4b37961ba9ac18c06d106e` |

[GitHub Packages doğrulaması](https://github.com/niqhtdevil35/airflow-studio/actions/runs/53013923200) temiz önbellekle `@niqhtdevil35/airflow-studio@8.0.0-rc.9` paketini indirdi. 30 profil dahil 36 dosya beklenen içerikle eşleşti. `rc` etiketi bu sürümü gösteriyordu.

Windows ZIP’inde 37, Web ZIP’inde 36 dosya doğrulandı. İmzasız `PoyrazFlow.exe --no-open` yerel bağlantıda beklenen editör dosyasını sundu. İki arşivi de ayrı klasörlerde, çevrimdışı Google Chrome 159.0.8154.113 ile sınadık. Her birinde 30 profil, 16 sistemin her biri için 19 devir örneği, 11 orta fan varyantı, dil seçimi, klavye, taslak, A/B karşılaştırması, geri alma, yineleme ve JSON kontrolleri geçti.

## Canlı demo

[GitHub Pages dağıtımından](https://github.com/niqhtdevil35/airflow-studio/actions/runs/53016447899) sonra galeri, editör, `LICENSE` ve `NOTICE.md` dosyalarını Web ZIP’iyle karşılaştırdık. Dört yanıt da arşivle birebir eşleşti.

| Canlı sayfa | Web ZIP’inde karşılığı | SHA-256 |
| --- | --- | --- |
| [Galeri](https://niqhtdevil35.github.io/airflow-studio/) | `Start.html` | `48024ea57c07f774690f4ca6fcfbaddf5803686489646f39e2b1a94eed946015` |
| [3B editör](https://niqhtdevil35.github.io/airflow-studio/PoyrazFlow.html) | `PoyrazFlow.html` | `853151ce82d297e93fa18e83d521b9482d4ab0a112ec138dc99dd4a6bbc0e756` |

Chrome’da [Türkçe](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450/mid-0) (390 × 844) ve [İngilizce](https://niqhtdevil35.github.io/airflow-studio/?lang=en#build/o11d/1450/mid-0) bağlantılar iki alt fanla açıldı. Orta fanı takıp çıkardığımızda alt sıradaki fan sayısı 2 → 3 → 2 oldu. Arka fan 1450 RPM’de kaldı. Bunlar masaüstü Chrome’da ayarlanan pencere boyutlarıdır.
