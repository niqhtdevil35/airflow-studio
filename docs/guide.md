# Poyraz Flow 8 · Resimli kullanım kılavuzu

**Hardware Lab önizlemesi:** [GPU montaj atölyesini açın](hardware/README.md). Yeni paket 30 profil içerir. Temiz açılışta Flagship Gaming gelir. Aşağıdaki RC2 deneyini tekrarlamak için **Referans deneyler → Lian Li** veya **Profiller → Referans deney** seçin.

[Tarayıcıda dene](https://niqhtdevil35.github.io/airflow-studio/?lang=tr) · [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Windows.zip) · [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Web.zip) · [PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-TR.pdf) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8.mp4) · [English](builds.md)

## 1. Bir kasa seçin

İndirdiğiniz ZIP dosyasının **tamamını** bir klasöre çıkarın. **Start.html** dosyasını Chrome veya Edge ile açın. Dil İngilizce ise sağ üstten **TR** düğmesine basın. Kurulum veya hesap gerekmez.

**Lian Li O11D EVO RGB** ile başlayın. Mavi çizgiler girişi, turuncu çizgiler egzozu gösterir. Çizgiler temsilîdir. Sağ üstteki duraklatma düğmesi hareketi durdurur.

Alt sırada sekiz kasa var. Telefonda kasalar arasında geçmek için görselin sağındaki okları kullanın. Galerideki ayarlar bilgisayarınızın gerçek fan devrini değiştirmez.

![Galeri ve sekiz donanım örneği](media/start.jpg)

## 2. Arka fanı 950 RPM’e indirin

Başlangıçta arka fan **1.450 RPM** değerindedir. **950 RPM dene** düğmesine basın. Klavyeyle ayarlamak için kaydırıcıya odaklanıp ok tuşlarını kullanın. Her adım 50 RPM’dir.

**Arka fan:** 26,6 → 18,0 CFM. **Toplam egzoz:** 81,0 → 72,8 CFM. CFM, dakikada taşınan havanın fit küp cinsinden hacmidir. Farkları ayrı ayrı inceleyin.

Basınç **+0,24 → +0,34 Pa** değişir. Bu yüzden diğer egzoz fanları aynı devirde biraz daha fazla hava taşıyabilir. Giriş ve egzoz çubukları fanları toplar. Pasif açıklıklardan da hava geçebilir.

![950 RPM’de arka fan, toplam egzoz ve basınç değerleri](media/result.jpg)

## 3. Ayarları 3B stüdyoya taşıyın

**3B stüdyoda aç** ile seçtiğiniz kasayı ve devri düzenleyiciye aktarın. Önceden açık bir taslak varsa **Düzeni uygula** ile onaylayın. **Esc** mevcut taslağı korur.

Solda donanım, ortada kasa, sağda ısıl tahminler ve hava dengesi bulunur. Sahneyi sürükleyerek döndürün. Telefonda panellere ulaşmak için sayfayı kaydırın.

**1 uyarı** görürseniz üzerine basın. Bu örnekte üst ön egzozun taze havayı işlemciye ulaşmadan çekebileceği belirtilir. Bu öneriyi ayrı bir karşılaştırmayla sınayın.

![3B stüdyoda hava dengesi ve sıcaklık tahminleri](media/flow.jpg)

## 4. Başka bir sistem deneyin

**Donanım → Hazır sistemler** ile galeriyi yeniden açın. Örneğin **Fractal Design North** düzeninde Sapphire Radeon RX 7800 XT ve ARCTIC arka fan bulunur. Yeni düzeni uygularsanız **Geri al** ile önceki düzene dönebilirsiniz.

Corsair, NZXT, Cooler Master, be quiet!, Antec ve APNX örneklerini aynı yöntemle inceleyin. APNX V2’nin başlangıç devri **1.100 RPM**, diğerlerinin **1.450 RPM** değerindedir.

Her kasada parça ve fan sayısı farklı olabilir. Sonuçları aynı düzenin iki ayarı arasında karşılaştırın. Satın almadan önce fiziksel ölçüleri üreticiden doğrulayın.

![Hazır sistemler ekranında Fractal Design North](media/builds.jpg)

## 5. Profili yedekleyin ve geri yükleyin

**Profiller → V8 JSON indir** ile çalışmanızı dosyaya kaydedin. Tarayıcıda **Kaydet** ile oluşturulan profiller başka bir tarayıcıya veya bilgisayara kendiliğinden taşınmaz.

**Profiller → İçe aktar** ile **profiles/o11d.json** dosyasını açın. İki ZIP paketinde de toplam **22 profil** bulunur. Başlangıç değerine dönmek için **Örnek sistem** düğmesini de kullanabilirsiniz.

Eski Studio 2–6 profillerini içe aktarırken ilk dosyayı koruyun. V8 kopyasını farklı adla kaydedin. Eksik özel parça uyarısı alırsanız parçaları içeren yedeği kullanın.

![Profiller menüsünde kaydetme ve içe aktarma](media/profiles.jpg)

## 6. Alt orta fanı takıp çıkarın

O11D’de **3/3 × 120 mm** üç dolu yuva demektir. Arka fan 1.450 RPM’deyken **Orta fanı çıkar** ile tahmini giriş 118,7’den 98,9 CFM’e iner. **Orta fanı tak** ile geri dönün.

**Görünüm → Montaj** yuva çaplarını gösterir. İki yuvada orta fan seçeneği yoktur. Kablo çakışırsa **Dijital ikiz → Kablo ve hortum** bölümünde ara noktayı taşıyın. **Profile uygula** ile kaydedip **+ Orta fanı tak** seçeneğini deneyin.

[LANCOOL 217](https://lian-li.com/product/lancool-217/) PSU üstünde üç yuva ve iki fanla gelir. [Vision-M](https://lian-li.com/product/o11-vision-m/) alt fanlarla GPU kablosunu kartın üstünden geçirmenizi ister. Kutu içeriğini ve montaj payını kontrol edin.

![Montaj görünümünde fan çapları ve konumları](media/mount.jpg)

## 7. İlk düzeni A olarak saklayın

O11D örneğinde **Görünüm → Akış** seçin. Oda sıcaklığı 22 °C ve yük **Oyun** olarak kalsın. Üç alt fan takılı ve arka fan 1.450 RPM’deyken egzoz **81,0 CFM** olmalı.

**Katmanlar ve karşılaştırma → A’yı sakla** düğmesine basın. Kasa modelini değiştirmeden bir fanı düzenleyin. A/B aynı kamera açısıyla incelemeyi kolaylaştırır.

Cam, kapak ve kablo katmanlarını gizlemek yalnızca görüntüyü değiştirir. A/B geçici bir karşılaştırmadır. Kalıcı kayıt için ayrıca profil indirin.

![A düzeni ve katman ayarları](media/compare.jpg)

## 8. Tek ayarı değiştirip karşılaştırın

Sol paneli aşağı kaydırın. **Fan düzeni → Arka** satırında yönü **Egzoz** olarak bırakın. **Devir sınırı** değerini 950 RPM yapıp **Değişiklikleri uygula** düğmesine basın.

**A’yı göster** ile 1.450 RPM’e, **B’yi göster** ile 950 RPM’e geçin. Toplam egzozda yaklaşık **8,2 CFM** düşüş beklenir. Düzenleyicide **Ctrl+Z** geri alır, **Ctrl+Y** yineler.

Sonuç farklıysa profili, yükü, fan eğrisini ve yönünü kontrol edin. Eski 6.0 sürümündeki fan tabloları farklıdır. Portable sürümü tahmini veya girdiğiniz fan eğrilerini kullanır.

![Arka egzoz fanını 950 RPM’e ayarlama](media/fan.jpg)

## 9. Görüntüyü ve sonucu paylaşın

**Görünüm → Ürün** ile örneğin APNX V2’yi döndürün. **Katmanlar ve karşılaştırma** menüsünde **4K PNG · Ürün** saydam görsel, **4K PNG · Açıklamalı** ise tahminleri içeren görsel oluşturur.

Bir deney paylaşırken sürümü, profili, sabit tuttuğunuz değerleri ve değişen ayarı yazın. Ham sensör kayıtlarını, kullanıcı adlarını ve cihaz kimliklerini kaldırın.

Bu sürüm adayında fiziksel doğrulama sürüyor. Akış çizgileri yön gösterir. Hızlı tahminleri gerçek sistemde kontrol edin. Profil düzenlemek yeni bir OpenFOAM çözümü başlatmaz.

![APNX V2 ürün görünümü](media/product.jpg)

## Windows, güvenlik ve sorun giderme

- **Windows:** İsteğe bağlı, imzasız `PoyrazFlow.exe` düzenleyiciyi `http://127.0.0.1:17849/` adresinde açar. Pencereyi kapatınca yerel sunucu durur. Uyarı alırsanız güvenlik ayarlarını koruyup HTML ile devam edin.
- **Canlı ölçüm:** HWiNFO paylaşımlı bellek veya LibreHardwareMonitor gerekir. Bu araçlar pakette bulunmaz. Yalnızca güvendiğiniz bir `liquidctl.exe` dosyası seçin.
- **Sahne boş:** Chrome veya Edge’de WebGL ve grafik hızlandırmasını kontrol edin. Galeri açılıyor ancak stüdyo açılmıyorsa iki HTML dosyasını aynı klasöre çıkardığınızdan emin olun.
- **İndirme denetimi:** PowerShell’de `Get-FileHash .\Poyraz-Flow-8-Windows.zip -Algorithm SHA256` çıktısını [SHA256SUMS.txt](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/SHA256SUMS.txt) ile karşılaştırın.

[Hata bildir](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) · [Gizli güvenlik bildirimi](../SECURITY.md) · [6.0 arşivi](TR.md) · [Sayısal sınırlar](../studio8/README.md#numerical-limits)
