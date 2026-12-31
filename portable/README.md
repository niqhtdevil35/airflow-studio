# Poyraz Flow · 8.0.0-rc.9 Portable · Fan mounting surfaces

Keep the previous folder and extract RC9 separately. Importing a profile replaces the current layout immediately. Save a V8 JSON backup first, open a copy and check fan direction, speed, position and power. In the simplified 3D view, removing a bottom fan now reveals the shared mounting panel.

Back up your V8 JSON before switching builds. For the O11D reference, choose **A/B slice** (A/B kesit) and compare 1450 and 950 RPM. CFM and Pa come from the fan network. The slice shows dimensionless speed; grey cells are excluded. **Heat & data** separates energy accounting from sensor trials. A synthetic worksheet cannot validate a PC.

Extract the complete ZIP. Open **`Start.html`** in Chrome or Edge and switch to English with **EN**. Pick one of eight showcase PCs or eight reference experiments, try **950 RPM**, then select **Open in 3D**. The gallery works offline. Its sliders use samples computed by the Portable solver.

The O11D example starts with three 120 mm bottom fans. **Remove center fan** and **Add center fan** let you test the difference at the same RPM. The count shows the example configuration and slot capacity. Check the actual parts included with your case separately.

If a custom cable blocks the center fan, move its waypoint in **Dijital ikiz → Kablo ve hortum**. Choose **Profile uygula** to save the route, then retry **+ Orta fanı tak**. Check the actual connector clearance and bend limits on your PC.

Open `PoyrazFlow.html` directly for the Turkish editor. **Hazır sistemler** reopens the gallery. **Profiller → İçe aktar** opens any of the 30 files in `profiles`. Select **Fan düzeni → Arka**, adjust **Devir sınırı**, then click **Değişiklikleri uygula**. **Geri al** undoes the change. Export your work with **Profiller → V8 JSON indir** before moving the files or changing browsers.

The Windows ZIP adds an optional unsigned `PoyrazFlow.exe`. It serves the editor on `127.0.0.1:17849` for local monitoring. Close its window to stop it. Hardware monitoring depends on external tools. The HTML works independently.

Portable uses simplified case shells and estimated or user-supplied fan curves. The original vendor STEP surfaces and external fan test tables are excluded. Archived flow results refer to their original inputs. Check fit and temperature against real hardware. The HTML includes dependency notices. Catalogue dimensions from Marcos Ponce are adapted for Studio's axes and units; see [source credits](https://github.com/niqhtdevil35/airflow-studio/blob/main/NOTICE.md).

**GPU · Mount orientation** compares a horizontal card with three experimental poses. Select VG4v4 to try different height stops. On the flagship, 20.32 mm hits an AIO hose. Preview the nearby 10.16 mm setting before applying. Missing dimensions still require physical checks. Detailed CFD is disabled with a bracket. Use **Sources** for offline method notes.

## Türkçe

RC9 ön sürümünü ayrı klasöre çıkarın. Eski klasörü ve V8 JSON yedeğini koruyun. İçe aktarma düzeni hemen değiştirir. Yedeğin kopyasını açıp fan yönlerini, devri, konumu ve gücü kontrol edin. **A/B kesit** ortak ölçekte birimsiz hızı, **Isı ve ölçüm** enerji hesabını ve ölçüm formunu açar. APNX V2 ray ölçüleri doğrulanmadı. Kaydırma yerine eş boyutlu yuvaları değiştirin.

ZIP arşivini bir klasöre çıkarın. **`Start.html`** dosyasını Chrome veya Edge ile açın. Gerekirse **TR** düğmesine basın. Bir kasa seçin, **950 RPM dene** ile toplam egzozu karşılaştırın. **3B stüdyoda aç** seçeneği ayarlarınızı `PoyrazFlow.html` dosyasına taşır. Açık bir taslağınız varsa **Düzeni uygula** ile onaylayın.

O11D örneğinde üç alt fan takılıdır. **Orta fanı çıkar** ve **Orta fanı tak** ile farkı aynı devirde karşılaştırın. **3/3**, örnekteki fan sayısını ve yuva kapasitesini gösterir. Kutu içeriğini üreticiden kontrol edin.

Özel kablo orta yuvayı kapatıyorsa **Dijital ikiz → Kablo ve hortum** bölümünde ara noktayı taşıyın. **Profile uygula** ile kaydedip **+ Orta fanı tak** seçeneğini deneyin. Gerçek montajda soket payını ve kablo büküm sınırını doğrulayın.

**GPU · Montaj biçimi** yatay kartı üç deneysel konumla karşılaştırır. İlk sistemde VG4v4 seçip 20,32 mm yüksekliği deneyin. Hortum teması nedeniyle bu ayar engellenir. 10,16 mm önerisini önizleyin. Eksik ölçüleri donanımda doğrulayın. Braketli montajda ayrıntılı CFD kapalıdır. **Kaynaklar** çevrimdışı yöntem notlarını açar.

**Hazır sistemler** ile sekiz vitrin sistemine ve sekiz referans deneye, **Profiller → İçe aktar** ile 30 JSON dosyasına ulaşabilirsiniz. **Geri al** son değişikliği kaldırır. Yedek için **Profiller → V8 JSON indir** seçeneğini kullanın. Windows paketindeki imzasız EXE isteğe bağlıdır. Kasa yüzeyleri temsilîdir. Alt fanı çıkarınca ortak montaj panelini görebilirsiniz. Tahmini veya kendi girdiğiniz fan eğrileri kullanılır. Sonuçları donanımda doğrulayın.

[Resimli kılavuz](https://github.com/niqhtdevil35/airflow-studio/blob/main/docs/guide.md) · [Downloads and video](https://github.com/niqhtdevil35/airflow-studio/releases)
