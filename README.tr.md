# Poyraz Flow

3B kasaya fan yerleştirin, iki düzenin hava akışını karşılaştırın ve her sonucun hangi tahmine, çözüme veya ölçüme dayandığını görün.

**[O11D’yi tarayıcıda aç](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450)** · **[RC2’yi indir](https://github.com/niqhtdevil35/airflow-studio/releases/tag/v8.0.0-rc.2)** · [Resimli kılavuz](docs/guide.md) · [English](README.md)

![Hardware Lab editöründe O11D EVO RGB ve RTX 5090 Founders Edition](docs/hardware/images/cover.webp)

**Hardware Lab, RC8 üzerine kurulu bir önizlemedir.** Canlı galeri ve yayımlanmış indirmeler RC2'dir. [Önizlemeyi derleyerek](studio8/README.md) çift fanlı masaüstü kartından profesyonel iş istasyonuna uzanan sekiz yeni sistemi açabilirsiniz. [Sistemler](docs/builds.md) · [RC8 karşılaştırma videosu](docs/rc8/compare.mp4)

## GPU fanlarıyla cam arasında ne kadar boşluk var?

![Aynı kamerayla yatay ve VG4v4 dikey montaj: O11D ve RTX 5090 FE](docs/hardware/images/pair.webp)

**GPU · Montaj biçimi** bölümünden braket seçin veya deneysel eğimi önizleyin. İlk sistemde deneysel braketi 24 mm içeri almak en dar cam aralığını 18,16 mm’den 42,16 mm’ye çıkarıyor. Aynı derinlikte 10° eğimle 19,97 mm kalıyor. En dar nokta fanın kenarına kayıyor. Bu değerler tahminidir. Ankrajları ve kablo bükümünü fiziksel olarak kontrol edin. Bu montajlarda ayrıntılı CFD kapalıdır.

[Atölye ve görüntüler](docs/hardware/README.md) · [Üretici ölçüleri](docs/hardware/catalog.md) · [Kaynaklar ve yöntemler](docs/hardware/sources.md) · [RC8 referans galerisi](docs/rc8/gallery.md)

## Arka fan yavaşlayınca ne değişiyor?

[O11D EVO RGB](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450) örneğinde **950 RPM dene** seçeneğini kullanın. Yalnızca modeldeki arka fan ayarı değişir. Bilgisayarınızın fan devrine müdahale edilmez.

| Arka fan | Arka egzoz | Toplam fan egzozu | Kasa basıncı | Karışık çıkış |
|---|---:|---:|---:|---:|
| [1.450 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/1450) | 26,6 CFM | 81,0 CFM | +0,24 Pa | 29,6 °C |
| [950 RPM](https://niqhtdevil35.github.io/airflow-studio/?lang=tr#build/o11d/950) | 18,0 CFM | 72,8 CFM | +0,34 Pa | 29,7 °C |

Arka fan 8,6 CFM kaybediyor. Artan kasa basıncı diğer egzoz fanlarının debisini biraz artırıyor. Toplam düşüş **8,2 CFM**. Debi ve basınç Portable ağ tahminidir. RC8 enerji hesabında oda 22 °C, yük 510 W. Gerçek donanım için 0,1 °C farkla güvenilir bir tercih yapılamıyor.

![Z = 221 mm kesitinde ortak hız ölçeğiyle 1450 ve 950 RPM](docs/rc8/both.webp)

RC8’de önce **1450 RPM’e dön** seçeneğine, ardından **İki düzeni karşılaştır → Δ** düğmesine basın. O anki ayar A olur. [Fark haritasında](docs/rc8/delta.webp) ekran kartının üstünde, arka çıkış yakınındaki azalmayı görebilirsiniz. XY kesiti, ızgara ve 160 CPU adımı ortaktır. Hız birimsizdir. Gri hücreler her iki koşuda da kapsam dışıdır. [Alanı okuma](docs/rc8/field.md)

## Önce montajı denetleyin

![O11D fan çapları ve montaj kılavuzları](docs/rc8/mount.webp)

**Montaj → Arka** altında panelden 20 mm uzaklaşmak ihracı engeller. Konumu sıfırlayıp ray boyunca 20 mm kaydırın. [İki konum](docs/rc8/repair.webp) · [Fan çalışma noktası](docs/rc8/point.webp)

APNX V2’de iki disk düz izdüşümde kesişiyor. Modelde aralarında 40 mm boşluk var. [İki derinlik düzlemini](docs/rc8/mounts.svg) inceleyip 3B önizlemeyi kullanın. Ray hareket aralığı bilinmiyor. 11 fanlı örnek, üreticinin belirttiği 10 × 120 mm kapasitesini aşıyor. [Ölçüler ve sınırlar](docs/rc8/mechanical.md)

## Sonuçlara ne kadar güvenebilirsiniz?

[Arşivdeki](docs/results.md) 16 OpenFOAM koşusunun 11’i geçti. [Yeni üç ağlı seride](docs/rc8/foam.md) orta ağ basınç kontrolünü geçemedi. Orta ve ince ağ arasındaki GPU blok farkı **1,58 °C**; hedef 1 °C. Bağımsız sensör karşılaştırması yok. [Studio 6 arşivindeki](docs/TR.md) ayrı kaba–ince ağ farkı **8,42 °C**.

[Yakınsama grafiği](docs/rc8/convergence.svg) · [Donanım ölçümü](docs/measurement.md) · [CPU ve WebGPU süreleri](docs/rc8/performance.md) · [Kabul kaydı](docs/rc8/progress.md)

## Çevrimdışı çalıştırma

Arşivin tamamını çıkarıp `Start.html` dosyasını Chrome veya Edge’de açın. Galeri iki dilli, düzenleyici ağırlıklı olarak Türkçedir. Windows’ta sensör izlemek için isteğe bağlı imzasız başlatıcı bulunur. Geçişten önce **Profiller → V8 JSON indir** ile yedek alın.

**Yayımlanmış RC2:** [Web ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Web.zip) · [Windows ZIP](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-Windows.zip) · [SHA-256](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/SHA256SUMS.txt) · [PDF](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8-TR.pdf) · [Video](https://github.com/niqhtdevil35/airflow-studio/releases/download/v8.0.0-rc.2/Poyraz-Flow-8.mp4)

**Hardware Lab:** [Derleme ve test](studio8/README.md) · [Galeri](docs/builds.md) · [30 profil](studio8/profiles/) · [Değişiklikler](CHANGELOG.md) · [Katkı](CONTRIBUTING.md) · [Güvenlik](SECURITY.md)

Önceki adı Airflow Studio. Özgün kod [MIT](LICENSE) kapsamındadır. [Üçüncü taraf koşulları ve atıflar](NOTICE.md).
