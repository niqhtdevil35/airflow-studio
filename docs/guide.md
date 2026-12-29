# Airflow Studio 8.0-rc Portable · resimli kullanım kılavuzu

[Paketler](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.1) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.1/Airflow-Studio-8.mp4) · [English](../README.md) · [Kaynak kod](../studio8/)

**Tarayıcı:** Web ZIP arşivini çıkarın ve `AirflowStudio.html` dosyasını yerelden açın. İnternet veya hesap gerekmez.

**Windows:** Windows ZIP arşivi aynı HTML dosyasını ve isteğe bağlı imzasız `AirflowStudio.exe` uygulamasını içerir. **Stüdyoyu aç** ile `http://127.0.0.1:17849/` sayfasını açabilirsiniz. Pencereyi kapatmak bağlantıyı durdurur. Güvenlik uyarısı alırsanız korumaları açık bırakıp HTML ile çalışabilirsiniz.

**Canlı ölçüm:** HWiNFO paylaşımlı bellek veya LibreHardwareMonitor gerekir. Bu araçlar pakete dahil değildir. Sensör adlarını ve kimliklerini paylaşmadan önce silin.

## 1. APNX V2  /  Ürün görünümü

ZIP dosyasını çıkarın. AirflowStudio.html dosyasını Chrome veya Edge ile açın. APNX V2 · örnek düzen ile başlayın. Görünüm menüsünden Ürün seçeneğine geçin.

![APNX V2  /  Ürün görünümü](media/product.jpg)

## 2. Profiller  /  O11D

Profiller → İçe aktar ile profiles/o11d.json dosyasını seçin. Pakette 16 düzen var. Özgün profilinizin bir kopyasını önce V8 JSON indir ile saklayın.

![Profiller  /  O11D](media/profiles.jpg)

## 3. Montaj  /  Fan yuvaları

Görünüm → Montaj ile fanları inceleyin. Aynı açıdaki fanları listeden adlarıyla seçin. Sürüklerken Shift hassas hareket sağlar. Kilit ve ray ayarlarını fiziksel montaj bölümünden kontrol edin.

![Montaj  /  Fan yuvaları](media/mount.jpg)

## 4. Arka fan  /  1.450 → 950 RPM

Fan düzeni → Arka bölümünde yönü Egzoz olarak bırakın. Devir sınırını 950 RPM değerine indirin. Değişiklikleri uygula düğmesine basın. Ctrl+Z ile geri alın, Ctrl+Y ile yineleyin.

![Arka fan  /  1.450 → 950 RPM](media/fan.jpg)

## 5. A/B  /  Düzenleri karşılaştırın

Katmanlar ve karşılaştırma → A’yı sakla ile mevcut düzeni kaydedin. Bir ayarı değiştirin ve A’yı göster ile ilk düzene dönün. Oda sıcaklığını ve güçleri aynı tutun.

![A/B  /  Düzenleri karşılaştırın](media/compare.jpg)

## 6. Akış  /  Sonucu paylaşın

Akış okları yönü gösterir. Hızlı model tahmin verir. Katmanlar ve karşılaştırma bölümünden 4K PNG · Ürün veya 4K PNG · Açıklamalı seçin. Düzeni tekrar kullanmak için ayrıca V8 JSON indirin.

![Akış  /  Sonucu paylaşın](media/flow.jpg)

## Sürüm geçişi ve sınırlar

Studio 2–6 JSON dosyalarını içe aktarın. Yeni kaydı V8 olarak farklı adla saklayın. Eski uygulama için ilk yedeğinizi koruyun. 17848 adresindeki yerel adayın tarayıcı kayıtları otomatik taşınmaz.

Portable sürümünde üretici STEP yüzeyleri, bu yüzeylere dayalı temas kontrolleri ve harici fan tabloları yoktur. Fan eğrinizi girebilirsiniz. Montajı üretici ölçüleriyle kontrol edin. GPU blok ortalaması, hava girişi ve yonga sensörü ayrı ölçütlerdir. Geometri veya yük değişince eski çözümün koşullarını kontrol edin.

Sahne boşsa Chrome veya Edge'de WebGL ve grafik hızlandırmasını denetleyin. Bağlantı açılamıyorsa ikinci bir Portable penceresi olup olmadığına bakın. [Hata bildirirken](https://github.com/niqhtdevil35/airflow-studio/issues/new?template=bug.yml) sürümü, tarayıcıyı, profili ve son işlemi ekleyin.
