# Poyraz Flow 8 · Resimli kullanım kılavuzu

**8.0.0-rc.9 · Fan montaj yüzeyleri** — [GPU montaj atölyesi](hardware/README.md) · [Derleme adımları](../studio8/README.md)

RC9 dağıtımı doğrulanana kadar aşağıdaki indirmeler RC8 sürümüne aittir.

[Tarayıcıda dene](https://niqhtdevil35.github.io/airflow-studio/?lang=tr) · [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Windows.zip) · [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-Web.zip) · [PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8-TR.pdf) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.8/Poyraz-Flow-8.mp4) · [English](builds.md)

## 1. Bir kasa seçin

RC9 paketinin **tamamını** yeni bir klasöre çıkarın. **Start.html** dosyasını Chrome veya Edge ile açın. Dil İngilizce ise sağ üstten **TR** düğmesine basın. Kurulum veya hesap gerekmez.

İlk açılışta **Flagship Gaming** gelir. Yanında **Popular Desktop** ve dikey GPU örneği bulunur. Sekiz vitrin sistemi ve sekiz referans deneyi arasından seçim yapabilirsiniz.

Arka fan deneyine geçmek için **Referans deneyler → Lian Li** seçin. Devir ayarı yalnızca modeli etkiler.

![Galeride Flagship Gaming ve sistem seçenekleri](rc9/tour/gallery.webp)

## 2. Arka fanı 950 RPM’e indirin

Başlangıçta arka fan **1.450 RPM** değerindedir. **950 RPM dene** düğmesine basın. Klavyeyle ayarlamak için kaydırıcıya odaklanıp ok tuşlarını kullanın. Her adım 50 RPM’dir.

**Arka fan:** 26,6 → 18,0 CFM. **Toplam egzoz:** 81,0 → 72,8 CFM. CFM, dakikada taşınan havanın fit küp cinsinden hacmidir. Farkları ayrı ayrı inceleyin.

Basınç **+0,24 → +0,34 Pa** değişir. Bu yüzden diğer egzoz fanları aynı devirde biraz daha fazla hava taşıyabilir. Giriş ve egzoz çubukları fanları toplar. Pasif açıklıklardan da hava geçebilir.

![950 RPM’de arka fan, toplam egzoz ve basınç değerleri](rc9/tour/rpm950.webp)

## 3. Ayarları 3B stüdyoya taşıyın

**3B stüdyoda aç** ile seçtiğiniz kasayı ve devri düzenleyiciye aktarın. Önceden açık bir taslak varsa **Düzeni uygula** ile onaylayın. **Esc** mevcut taslağı korur.

Solda donanım, ortada kasa, sağda ısıl tahminler ve hava dengesi bulunur. Sahneyi sürükleyerek döndürün. Telefonda panellere ulaşmak için sayfayı kaydırın.

Görsel ayrı bir örnektir: Flagship Gaming, 646,67 W. O11D referans deneyi 510 W kullanır. Sıcaklık tahminlerini karşılaştırırken aynı profilde kalın.

![3B stüdyoda Flagship Gaming ve sıcaklık tahminleri](rc9/tour/editor.webp)

## 4. GPU ile cam arasındaki boşluğu inceleyin

**Donanım → Hazır sistemler** altında dikey GPU örneğini açın. **GPU → Montaj biçimi** bölümünde VG4v4 braketini inceleyin. Modelde cam açıklığı 38,16 mm’dir.

Deneysel brakete geçin. 24 mm içeri alıp 10° eğdiğinizde en dar aralık 19,97 mm olur. VG4v4 eğim açıları doğrulanamadığından yalnızca nötr açı seçilebilir.

Montajı ve kablo bükümünü fiziksel olarak kontrol edin. Braketli modellerde ayrıntılı CFD kapalıdır. Cam aralığından sıcaklık avantajı çıkarılamaz.

![Deneysel eğim ve cam açıklığı](rc9/tour/glass.webp)

## 5. Profili yedekleyin ve geri yükleyin

**Profiller → V8 JSON indir** ile çalışmanızı dosyaya kaydedin. Tarayıcıda **Kaydet** ile oluşturulan profiller başka bir tarayıcıya veya bilgisayara kendiliğinden taşınmaz.

**Profiller → İçe aktar** ile **profiles/o11d.json** dosyasını açın. İki ZIP paketinin her birinde **30 profil** bulunur. İçe aktarma mevcut düzeni hemen değiştirir. Eski klasörü koruyun. Yedeğin bir kopyasını açıp fan yönlerini, devri, konumu ve gücü kontrol edin.

Eski Studio 2–6 profillerini içe aktarırken ilk dosyayı koruyun. V8 kopyasını farklı adla kaydedin. Eksik özel parça uyarısı alırsanız parçaları içeren yedeği kullanın.

![Profiller menüsünde kaydetme ve içe aktarma](rc9/tour/profiles.webp)

## 6. Alt orta fanı takıp çıkarın

O11D’de **3/3 × 120 mm** üç dolu yuva demektir. Arka fan 1.450 RPM’deyken **Orta fanı düzenle → Boş → Değişiklikleri uygula** ile tahmini giriş 118,7’den 98,9 CFM’e iner. **+ Orta fanı tak** ile geri dönün.

Orta fanı çıkarınca ortak montaj yüzeyi görünür. **Görünüm → Montaj** yuva çaplarını gösterir. İki yuvada orta fan seçeneği yoktur. Kablo çakışırsa **Dijital ikiz → Kablo ve hortum** bölümünde ara noktayı taşıyın. **Profile uygula** ile kaydedip **+ Orta fanı tak** seçeneğini deneyin.

[LANCOOL 217](https://lian-li.com/product/lancool-217/) PSU üstünde üç yuva ve iki fanla gelir. [Vision-M](https://lian-li.com/product/o11-vision-m/) alt fanlarla GPU kablosunu kartın üstünden geçirmenizi ister. Kutu içeriğini ve montaj payını kontrol edin.

![Montaj görünümünde fan çapları ve konumları](rc9/tour/mount.webp)

## 7. İlk düzeni A olarak saklayın

O11D örneğinde **Görünüm → Akış** seçin. Oda sıcaklığı 22 °C ve yük **Oyun** olarak kalsın. Üç alt fan takılı ve arka fan 1.450 RPM’deyken egzoz **81,0 CFM** olmalı.

**Katmanlar ve karşılaştırma → A’yı sakla** düğmesine basın. Kasa modelini değiştirmeden bir fanı düzenleyin. A/B aynı kamera açısıyla incelemeyi kolaylaştırır.

Cam, kapak ve kablo katmanlarını gizlemek yalnızca görüntüyü değiştirir. A/B geçici bir karşılaştırmadır. Kalıcı kayıt için ayrıca profil indirin.

![Arka fanın basınç ve debi eğrisindeki çalışma noktası](rc9/tour/point.webp)

## 8. Tek ayarı değiştirip karşılaştırın

Sol paneli aşağı kaydırın. **Fan düzeni → Arka** satırında yönü **Egzoz** olarak bırakın. **Devir sınırı** değerini 950 RPM yapıp **Değişiklikleri uygula** düğmesine basın.

**A’yı göster** ile 1.450 RPM’e, **B’yi göster** ile 950 RPM’e geçin. Toplam egzozda yaklaşık **8,2 CFM** düşüş beklenir. Düzenleyicide **Ctrl+Z** geri alır, **Ctrl+Y** yineler.

Ortak ölçekte görmek için 1.450 RPM’e dönüp **A/B kesit** açın. Gri hücreler karşılaştırma dışındadır. Renkler birimsiz hızı gösterir.

![Arka egzoz fanının iki ayarı aynı kesitte](rc9/tour/pair.webp)

## 9. Görüntüyü ve sonucu paylaşın

**Görünüm → Ürün** ile kasayı döndürün. **Katmanlar ve karşılaştırma** menüsünde **4K PNG · Ürün** saydam görsel, **4K PNG · Açıklamalı** ise tahminleri içeren görsel oluşturur.

Bir deney paylaşırken sürümü, profili, sabit tuttuğunuz değerleri ve değişen ayarı yazın. Ham sensör kayıtlarını, kullanıcı adlarını ve cihaz kimliklerini kaldırın.

Bu sürüm adayında fiziksel doğrulama sürüyor. Akış çizgileri yön gösterir. Hızlı tahminleri gerçek sistemde kontrol edin. Profil düzenlemek yeni bir OpenFOAM çözümü başlatmaz.

![Aynı kamerada yatay ve dikey ekran kartı](rc9/tour/orientation.webp)

## Windows, güvenlik ve sorun giderme

- **Windows:** İsteğe bağlı, imzasız `PoyrazFlow.exe` düzenleyiciyi `http://127.0.0.1:17849/` adresinde açar. Pencereyi kapatınca yerel sunucu durur. Uyarı alırsanız güvenlik ayarlarını koruyup HTML ile devam edin.
- **Canlı ölçüm:** HWiNFO paylaşımlı bellek veya LibreHardwareMonitor gerekir. Bu araçlar pakette bulunmaz. Yalnızca güvendiğiniz bir `liquidctl.exe` dosyası seçin.
- **Sahne boş:** Chrome veya Edge’de WebGL ve grafik hızlandırmasını kontrol edin. Galeri açılıyor ancak stüdyo açılmıyorsa iki HTML dosyasını aynı klasöre çıkardığınızdan emin olun.
- **İndirme denetimi:** PowerShell’de `Get-FileHash .\Poyraz-Flow-8-Windows.zip -Algorithm SHA256` çıktısını aynı sürümdeki `SHA256SUMS.txt` ile karşılaştırın.

[Hata bildir](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) · [Gizli güvenlik bildirimi](../SECURITY.md) · [6.0 arşivi](TR.md) · [Sayısal sınırlar](../studio8/README.md#numerical-limits)
