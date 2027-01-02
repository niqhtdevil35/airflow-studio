# Poyraz Flow görsel regresyon testleri

`ci/rc8-visualci` dalının tabanı Hardware Lab `397b712`. [Proje](https://app.visualci.com/niqhtdevil35/airflow-studio) mevcut GitHub App bağlantısını kullanır. `Poyraz Flow visual tests` her PR güncellemesinde ve `main` push'unda çalışır. `Studio checks` ve yayın işleri bağımsız kalır.

## Yerel tekrar

Depo kökünde Node 24 ve Python 3.12 ile çalıştırın. İki çıktı dizini de yeni veya boş olmalı. Önceki çıktıları korumak için yeni denemede farklı dizinler seçin.

```sh
npm ci --prefix studio6/pcCaseAirflow/studio --no-audit --no-fund
npm ci --prefix portable --ignore-scripts --no-audit --no-fund
python -B portable/build.py out/visual-app --test
node --test portable/visualci.test.mjs
node portable/visualci.mjs out/visual-app out/visual-local chrome
```

`--test` mevcut sayısal testler için `examples/requirements.txt` bağımlılıklarını kullanır. Yerel inceleme Google Chrome'dadır. Ubuntu 24.04 üzerinde CI tarayıcısıyla tekrarlamak için:

```sh
node portable/node_modules/playwright-core/cli.js install --with-deps chromium
node portable/visualci.mjs out/visual-app out/visualci chromium
```

## Kapsam ve kabul

| Piksel, DPR 1 | Görünüm | PNG |
| --- | --- | ---: |
| 390×844 | Türkçe telefon galerisi | 1 |
| 768×1024 | İngilizce tablet galerisi | 1 |
| 1366×768 | Türkçe başlangıç | 1 |
| 1920×1080 | Editör, kasa kataloğu, katman ayarları, izometrik/ön/yan kamera, kapağı gizlenmiş üst radyatör, fan montajları, alt giriş ve arka egzoz ayarları, CPU A/B kesiti, yatay/dikey/eğimli GPU | 14 |
| 2560×1440 | Dört konumlu GPU atölyesi | 1 |
| 3840×2160 | Şematik akış ve parçacıklar | 1 |

İki çevrimdışı oturumda `771992` seed, sabit UTC tarihi, SwiftShader, sabit kamera ve azaltılmış hareket kullanılır. Fan ve parçacıklar uygulamanın ilk karesinde kalır. Test fontları, görselleri, iki çizim karesini ve WebGL işlemlerini bekler. Sahne, akış katmanı, önizlemeler ve A/B haritasında piksel çeşitliliğini sınar. GPU yönü değiştiğinde kasanın üç fan ankrajı ekranda sabit kalmalı ve sahne pikselleri değişmelidir. Bu denetimler görsel incelemeyi tamamlar; fiziksel montaj veya akış doğruluğu ölçmez.

İki tur aynı ortamda bayt düzeyinde eşleşirse yalnız 19 PNG yazılır. Farklı işletim sistemi ve tarayıcılar arasında eşitlik beklenmez. `visualci.yml` yalnız `out/visualci` klasörünü yükler. Studio 6 PDF'leri, önceki ürün çekimleri, ikinci tur ve yerel test dosyaları VisualCI'a gönderilmez. Eşleşmeyen çiftler ayrı bir `-differences` dizinine yazılır; CI bu çiftleri GitHub Actions üzerinde `unstable-pairs` adıyla iki gün saklar ve VisualCI yüklemesini durdurur.

Her turda galeri, editör ve 4K akış görünümü ayrı tarayıcı oturumlarında açılır. Editör doğrudan 1920 × 1080 boyutunda başlar. Dikey GPU çekiminden önce aynı oturumda 4K’dan 1080p’ye dönülmez. Akış oturumu `flagship` profilini yeniden yükler. Varsayılan karo boyutları korunur. Önceki çekimlerle farkları incelerken aynı HTML dosyasını iki ayarla karşılaştırın. Referansları otomatik güncellemeyin.

Yalnız çekim tarayıcısında sayfa katmanları CPU’da çizilir ve birleştirilir; kısmi karo güncellemeleri kapalıdır. WebGL sahnesi SwiftShader kullanır. Önceki çizim ayarlarına göre kenar ve gölge pikselleri değişebilir. İki tur arasında PNG dosyalarının tamamı yine bayt düzeyinde eşleşmelidir.

## İnceleme

[Resmî GitHub Actions kılavuzu](https://visualci.com/docs/ci/github-actions.md): `DocSpring/visualci-action@v1` OIDC kullanır. Kalıcı anahtar gerekmez. İlk çalışmada henüz onaylı referans bulunmayabilir. Yükleme işleminin başarılı olması görsellerin kabul edildiği anlamına gelmez.

1. `list_builds` ve `get_build` ile PR numarası, commit ve görüntü sayısını kontrol edin. `get_snapshot` ile yeni ve değişmiş görüntüleri inceleyin. İlk çalışmada yeni görüntüleri tek tek kontrol edin.
2. `visual-regression-engineer` ajanından etkilenen ekranı aynı profil ve kamerayla yeniden üretmesini isteyin. Eksik parçaları, taşmaları, fan yönlerini ve kablo temasını inceleyin.
3. Hatanın kaynağını düzeltip iki turu yeniden çalıştırın. Onaylı referans ve varsa bir önceki build ile karşılaştırın. Görsel kabulü insan incelemesine bırakın.
