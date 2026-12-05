# StokLab — Stok Takip Programı

Hammadde ve ticari mal stoklarını sürekli/aralıklı envanter ve FIFO, LIFO, ağırlıklı ortalama yöntemleriyle; stok kartı, yevmiye kayıtları ve T hesabı üzerinden gösteren Türkçe eğitim uygulaması.

- Geliştirilen sürüm: https://github.com/amutluay/stoklab
- Uygulama: https://amutluay.github.io/stoklab/
- Başlangıç kaynağı: https://github.com/Hamuray/Hammadde-Stok-Takip
- Kaynak uygulamanın yayını: https://hamuray.github.io/Hammadde-Stok-Takip/
- İçe aktarılan başlangıç: `1c57f35`

## Yerelde çalıştırma

Node.js 22.12 veya üzeri ve npm gerekir. `.nvmrc`, Node 22 serisini seçer.

```sh
cd /Users/alihakan/CodexProjects/Hammadde-Stok-Takip
npm ci
npm run dev
```

Uygulama: http://127.0.0.1:5173

Geliştirme sunucusu dosya değişikliklerini otomatik yükler. Kapatmak için terminalde `Ctrl+C` kullanın. `index.html` dosyasını doğrudan çift tıklamak yerine sunucuyu kullanın.

## Komutlar

| Komut | İşlev |
| --- | --- |
| `npm run dev` | Yerel geliştirme sunucusu |
| `npm test` | Hesaplama ve senaryo testleri |
| `npm run build` | `dist/` klasöründe statik üretim çıktısı |
| `npm run preview` | Üretim çıktısını http://127.0.0.1:4173 adresinde açar |
| `npm run check` | Testler ve üretim derlemesi |

“Yazdır” görünümü A4 dikey ve 10 mm kenar boşluğu kullanır. Stok kartı sütunları baskıda sabittir; sayılar ve `T:` önekleri aynı satırda kalır. Uzun stok kartında sütun başlıkları sonraki sayfada tekrar eder, dönem sonu/toplam satırı yalnızca en sonda gösterilir. Muhasebe kayıtları yeni sayfadan başlar; kompakt yevmiye kayıtları solda, T hesabı sağda aynı sayfada yer alır.

PDF çıktısının önerilen dosya adı seçili stok türünü, envanter sistemini ve maliyet yöntemini içerir (örneğin `StokLab - Ticari Mal - Aralıklı Envanter - FIFO.pdf`). Baskı penceresi kapatıldığında uygulamanın sekme başlığı geri yüklenir.

## Klasör yapısı

```text
index.html                 Sayfa iskeleti
src/
  main.js                  Uygulama girişi ve stil yüklemesi
  app.js                   Durum, kullanıcı olayları ve işlem akışı
  domain/
    inventory.js           Stok ve yöntem karşılaştırma motoru
    accounting.js          Senaryonun yevmiye kayıtları
    questions.js           Alış/kullanım soruları
    quickCreate.js         Ön tanımlı sıralarla mevcut algoritmadan soru üretimi
    stockTypes.js          Stok türüne göre metinler ve hesaplar
  ui/
    dom.js                 DOM yardımcıları
    render.js              Stok kartı, yevmiye ve T hesabı görünümü
  shared/format.js         Türkçe sayı ve tutar biçimlendirme
  styles/main.css          Mevcut görünüm, mobil ve yazdırma kuralları
tests/inventory.test.js    Hesaplama ve senaryo doğrulamaları
docs/architecture.md       Mevcut kapsam ve yeniden tasarım için teknik temel
vite.config.js             Yerel sunucu ve statik derleme ayarları
```

## Kullanım ve kapsam

Stok seçimi alanının sağındaki “Hızlı Oluştur” ana düğmesi başlangıçta `GGÇGÇ` sırasıyla sorular üretip tabloya aktarır. Yanındaki açılır menüde `GGÇGÇ`, `GGÇ`, `GGÇÇGÇ`, `GGGÇÇ` ve `GGÇÇGGÇÇ` sıraları bulunur (G: giriş, Ç: çıkış). Menüden bir sıra seçmek o sırayı hemen oluşturur; ana düğme sonraki tıklamalarda son seçilen sırayı tekrar kullanır. “Temizle” verileri sıfırlar, seçilen hızlı sıra korunur.

Hızlı oluşturma stok türünü, envanter sistemini ve maliyet yöntemini ekrandaki seçimlerden alır. Mevcut işlemleri silmeden yeni soruları sona ekler; 10 işlem sınırına sığmayan sıralar pasiftir. Bekleyen soru veya kapanmış dönem varken hızlı oluşturma kullanılamaz. Enflasyon başlangıçta işaretlidir; kullanıcı kapatırsa bu tercihe uyulur. Miktar, fiyat artışı ve %70 çıkış miktarı normal soru üretimiyle aynı algoritmadan gelir. Aralıklı envanterde dönem otomatik kapanmaz; “Dönemi Hesapla” ayrıca kullanılır.

Önce stok türünü, envanter sistemini ve maliyet yöntemini seçin, giriş sorusu üretip tabloya aktarın; ardından yeni alışlar veya çıkışlar oluşturun. Bir senaryo en fazla 10 işlem içerir. İlk soru üretildiğinde üç seçim de kilitlenir; “Temizle” ile yeni senaryoya geçilir. Enflasyon seçeneği sonraki alış fiyatını önceki alışa göre artırır. “Altı Yöntemi Karşılaştır”, aynı işlem geçmişini sürekli ve aralıklı envanterde FIFO/LIFO/AOM ile hesaplar. Altı satırlı tabloda çıkış maliyeti ve kalan stok değeri karşılaştırılır; seçili yöntem vurgulanır. Sürekli AOM hareketli, aralıklı AOM dönem sonu ortalamasıdır. Aralıklı envanterde bu tablo dönem kapandıktan sonra açılır; sürekli envanterde aralıklı satırlar aynı geçmişin dönem sonu değerlemesini temsil eder. Karşılaştırma stok kartı veya muhasebe kayıtlarını değiştirmez.

“Yöntem Değiştir”, en az bir işlem aktarıldıktan sonra stok türü, envanter sistemi ve maliyet yöntemi seçimlerini yeniden açar. Her seçim değişikliğinde aynı giriş/çıkış miktarları ve alış fiyatları yeniden oynatılır; stok kartı, soru metinleri, muhasebe kayıtları, T hesabı, katmanlar ve karşılaştırma vurgusu yeni seçime göre kurulur. İşlemler silinmez, çoğalmaz veya yeniden rastgele üretilmez; 10 işlem sınırı da sıfırlanmaz. “Seçimi Tamamla” seçimleri kilitler. Yeni soru üretmek de seçimleri kilitler; bekleyen soru varsa önce tabloya aktarılmalıdır.

Daha önce dönem sonu hesaplandıysa yöntem değişikliği kapanış durumunu korur ve aralıklı envanterde tek kapanış kaydını yeni yönteme göre oluşturur. Henüz dönem hesaplanmadıysa aralıklı görünüm açık kalır ve “Dönemi Hesapla” gerekir. Kapanmış aralıklı dönemden sürekli envantere geçip yeni işlem eklemek, önceki dönem sonu hesabını geçersiz kılar; aralıklı sisteme dönüldüğünde güncel geçmiş için yeniden dönem hesabı yapılır. “Temizle” tüm geçmişi gerçekten sıfırlamak içindir.

Giriş sorusundaki miktar ve birim fiyatı cümle içindeki sayı alanlarında değiştirilebilir. Miktar pozitif tam sayı, fiyat en az 0,01 ve en fazla iki ondalık basamak olmalıdır. “Tabloya Aktar”, düzenlenen değerleri stok kartına, geçmiş sorulara, muhasebe kayıtlarına ve T hesabına aktarır. Geçersiz veya boş girişte aktarım düğmesi pasif olur. Enflasyonlu sonraki soru da son aktarılan birim fiyatını temel alır.

Çıkış sorusunun miktarı da aynı şekilde değiştirilebilir. Pozitif tam sayı olmalı ve o andaki mevcut stoku aşmamalıdır. Üretim/satış cümlesinin diğer kelimeleri korunur. Düzenlenen çıkış miktarı tüm stok türlerinde, envanter sistemlerinde ve maliyet yöntemlerinde hesaplamaya esas olur.

Sürekli envanterde her çıkışın maliyeti ve muhasebe kaydı o işlemde hesaplanır. AOM hareketli ağırlıklı ortalamadır.

Aralıklı envanterde her işlem tek satırdır. Alışın miktar/fiyat/tutarı yazılır ve alış kaydı hemen oluşturulur. Çıkış ve kalan için yalnızca miktar izlenir; tutar hücreleri dönem sonuna kadar boş kalır. “Dönemi Hesapla” en az bir çıkış sorusu tabloya aktarıldıktan sonra etkinleşir; bekleyen soru varken pasiftir. Son toplam satırında çıkış ve kalan maliyetini bulur; tüm çıkışlar için bir muhasebe kaydı ve T hesabında bir alacak hareketi oluşturur. Dönem kapandıktan sonra yeni işlem eklenemez ve tekrar hesaplama kayıt çoğaltmaz. “Temizle” ile yeni bir dönem başlatılır. 10 işleme ulaşmak dönemi otomatik kapatmaz; hiç çıkış aktarılmadıysa yeni senaryo başlatılması gerekir.

Aralıklı FIFO/LIFO tüm dönem alışlarını tek havuz olarak kullanır; AOM toplam alış tutarı / toplam alış miktarıyla hesaplanır. FIFO/LIFO'da birden fazla katman kalırsa kapanışta toplam satırının üstünde her katmanın miktarı, alış fiyatı ve tutarı açık turuncu hücrelerde gösterilir; kalan toplamının fiyat hücresi boş bırakılır. Tek katmanda ve AOM'de kalan bilgi tek toplam satırındadır. Aralıklı FIFO/LIFO'da dönem sonu çıkış fiyatı boş bırakılır; çıkışın toplam miktar ve maliyeti gösterilir. AOM'de ağırlıklı ortalama birim maliyet gösterilir. Dönem içindeki kalan miktar giriş − çıkış farkıdır; açılış stoku ve fiziksel sayım farkı bu eğitim senaryosunda yoktur. T hesabında kapanış öncesi gösterilen bakiye henüz maliyet kaydı yapılmamış alış bakiyesidir.

- Hammadde: alışta 150 / 191 / 320, kullanımda 710 / 150; T hesabı 150.
- Ticari mal: alışta 153 / 191 / 320, satışın maliyetinde 621 / 153; T hesabı 153.

Ticari mal çıkışı satılan malın maliyetini gösterir. Satış fiyatı üretilmediği için satış hasılatı, müşteri ve hesaplanan KDV kaydı bu senaryonun kapsamında değildir.

Aralıklı envanterde de alışlar, istenen eğitim akışına uygun olarak 150/153 stok hesabına kaydedilir; ayrı bir alışlar hesabı kullanılmaz. Yöntemlerin dönem sonu maliyet mantığı için [OpenStax — Periodic Method](https://openstax.org/books/principles-financial-accounting/pages/10-2-calculate-the-cost-of-goods-sold-and-ending-inventory-using-the-periodic-method) esas alınmıştır.

Bu sürüm mevcut uygulamanın geliştirmeye hazırlanmasıdır. Yeni görsel tasarım sonraki aşamadır. Uygulama bir eğitim simülasyonudur; sunucu, kullanıcı hesabı ve kalıcı stok veritabanı yoktur. Sayfa yenilendiğinde senaryo sıfırlanır. KDV oranı kaynak uygulamadaki sabit %20 eğitim varsayımıdır. Hesaplamalar JavaScript sayılarıyla yapılır; ekranda iki ondalık basamağa yuvarlanır.

## Yayınlama

Derleme çıktısı göreli varlık yolları kullanır; `/stoklab/` gibi alt dizinlerde de çalışır. `.github/workflows/deploy.yml`, `main` dalına gönderilen her değişiklikte bağımlılıkları kurar, testleri ve üretim derlemesini çalıştırır, ardından `dist/` içeriğini GitHub Pages'e yayımlar. Repo ayarlarında Pages kaynağı **GitHub Actions** olmalıdır. Akış Actions sekmesinden elle de başlatılabilir. Kaynak `index.html` dosyasını tek başına yüklemek yeterli değildir; derleme çıktısı kullanılmalıdır.
