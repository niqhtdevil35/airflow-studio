# RC5 / RC7 · Ürün ışığı ve kamera

**Seçim: B.** İlk O11D ve APNX V2 görüntülerinde cam ve beyaz dolgu ışığı grafit yüzeyleri aynı griye yaklaştırıyordu. Kasalar alt araçlara çok yakındı. Telefonda üst yazılar ve alt düğmeler kasa sınırını örtüyordu. İnce fan yazıları uzaktan okunmuyordu. Tasarımda ölçü etiketleri montaj katmanında kalıyor; ürün kadrajı modelin izdüşümüne göre üst ve alt boşluk bırakıyor. Telefon kontrollerinin yerleşimi arayüzün sorumluluğunda.

İki görüntü de çevrimdışı Portable uygulamasının **O11D** profili. Aynı Chrome 159.0.8154.113, Windows, ANGLE SwiftShader, 1920 × 1080 CSS piksel, DPR 1, Dengeli, seed 771992, duraklatılmış rotor, ortografik kamera (yatay 0,49 rad, düşey 0,235 rad, yakınlık 1). WebGL katmanı #0b111a üzerinde WebP olarak kaydedildi. Karşılaştırma son alt taşıyıcı yüksekliği düzeltmesinden önce yapıldı.

| A · Beyaz dolgu | B · Yönlü ışık |
| --- | --- |
| ![A, açık gri iç yüzeyler](lighting-a.webp) | ![B, koyu kasa ve belirgin pompa kenarı](lighting-b.webp) |

A: beyaz yönlü ışıklar 2,35 / 1,3 / 1,3; yarımküre 1,6; ortam 0,82; poz 1,13. B: sol üst sıcak ana ışık 3,65; sağ soğuk dolgu 1,21; arka kenar 3,8; yarımküre 0,68; ortam 0,48; poz 1,04. B'de pompa gövdesinin eğriliği ve hortumlar daha belirgin. Aynı iki denemede APNX V2'nin yan fan kanatları çerçeveden daha iyi ayrıldı. B'nin bedeli radyatörün gölgede kalan yüzündeki düşük kontrast.

`view.quality()` etkin adı döndürür. `view.quality(level)` yalnız çizim bütçesini değiştirir. Gölgeler sahne değişince yenilenir; dönen kanatların gölgesi her karede hesaplanmaz.

| Seviye | Çizim DPR aralığı | Gölge kenarı (px) | Kanat en çok (satır × sütun) |
| --- | --- | ---: | --- |
| low | 1 | kapalı | 5 × 3 |
| balanced (varsayılan) | 1,25–1,5 | 1024 | 10 × 5 |
| high | 1,65–1,875 | 1536 | 16 × 9 |
| studio | 2–2,5 | 2048 | 16 × 9 |

`view.preset(name)`: `front`, `rear`, `top`, `side`, `iso`, `product`. Cam katmanı geçici olarak `view.layers(['glass'])` ile gizlenebilir; diğer gizli katmanlar da listeye eklenmelidir. Kesitte mevcut `twin.cut` kullanılır. Kutu camda tek dış yüz çizilir; kırılma modellenmez. Temas gölgesi yumuşak bir izdüşümdür. Delik dokusu, kenar kıvrımı, fan bağlantıları, göbek ve destekler temsilîdir. Seçim ve CFD geometrisi değişmez. Rotorun görsel açısı kare başına kanat aralığının %41'iyle sınırlıdır. Görüntüden fiziksel devir ölçülemez.

Kaynak: bu depodaki `view.js`, usule dayalı yerel dokular ve Three.js 0.180.0 `RoomEnvironment` (MIT, mevcut bildirimler `NOTICE.md`). Görseller uygulama çıktısıdır; harici görsel veya CDN kullanılmadı.
