# Teknik temel ve yeniden tasarım sınırları

## Kaynak uygulama

3 Aralık 2026 tarihinde `Hamuray/Hammadde-Stok-Takip`, `main` dalındaki `1c57f35` sürümünden içe aktarıldı. Kaynakta tek bir `index.html` bulunuyordu. CSS, kullanıcı olayları, hesaplama, senaryo durumu ve DOM oluşturma bu dosyadaydı; paket yönetimi, testler ve geliştirme komutları yoktu. Orijinal sürüm Git geçmişinden erişilebilir.

## Uygulanan düzen

Mevcut davranış ve görsel dil korunarak ES modüllerine ayrıldı. Vite geliştirme sunucusu ve statik derleme için kullanılır; çalışma zamanında ek bir arayüz çatısı yoktur. Kütüphane sürümü kilit dosyasında sabittir.

`domain` modülleri DOM'a erişmez. `inventory.js`, alış, çıkış, kalan değer ve geçmişi yeniden oynatma işlemlerinin tek kaynağıdır. İşlemler mevcut stok miktarını aşamaz; geçersiz girişler mutasyondan önce reddedilir. FIFO/LIFO katmanları alış sırasıyla saklanır; LIFO çıkışta son katmandan tüketir. Ağırlıklı ortalama yalnızca yeni alışta güncellenir.

`app.js` senaryoyu ve bekleyen soruyu yönetir. En fazla 10 işlem, yöntem kilidi, %70 çıkış miktarı ve rastgele alış üretimi korunmuştur. `ui` modülleri yalnızca görünüm üretir. Yeni tasarımda HTML, CSS ve render katmanı değiştirilirken hesaplama motoru yeniden kullanılabilir.

`quickCreate.js`, ön tanımlı G/Ç sıralarını `createPurchaseQuestion` ve `createIssueQuestion` ile üretir. Maliyet yöntemi veya stok türü için ikinci bir hesaplama motoru içermez. Üretim önce miktar/son fiyat kopyasında yapılır; sonra normal aktarımın kullandığı `renderRecordedOperation` üzerinden mevcut senaryoya eklenir. Sıra tercihi senaryo verilerinden ayrıdır. Kalan işlem hakkına sığmayan seçenekler, bekleyen soru ve kapanmış dönem hem görünüm hem olay işleyici düzeyinde engellenir.

Stok türleri `domain/stockTypes.js` üzerinden seçilir. Hammadde varsayılan olarak 150/710 hesaplarını, ticari mal 153/621 hesaplarını kullanır. Aynı stok motoru iki türde de çalışır. “Yöntem Değiştir” seçimleri açar; `rebuildScenario` sayısal işlem geçmişini kopyalar ve `renderRecordedOperation` ile her işlemi yeni seçimler altında yeniden uygular. Normal aktarım da aynı uygulama/render yolunu kullanır. Geçmiş metinleri ve muhasebe kayıtları sayısal geçmişten yeniden türetilir, eski kayıtlar eklenerek çoğaltılmaz. `selectionUnlocked` seçimlerin açık kalmasını, `periodCalculated` aynı geçmişin kapanış isteğini ve `resultsVisible` karşılaştırmanın görünürlük niyetini tutar. Yeni işlem `periodCalculated` değerini sıfırlar; yeniden görüntüleme bu değeri korur. “Temizle” geçmişi, yevmiye kayıtlarını ve T hesabını birlikte sıfırlar. Ticari malda yalnızca satışın maliyet kaydı oluşturulur; satış fiyatı/hasılat kaydı bu kapsamda yoktur.

`inventorySystem`, `perpetual` veya `periodic` değerini alır. Aralıklı modda alış katmanları dönem boyunca tüketilmeden korunur; çıkışta miktar azalır, maliyet `null` olarak ertelenir. `remainingValue` açık dönemde değer döndürmez. `closePeriod`, tüm dönem alışlarını seçili yönteme göre tek seferde değerler ve dönemi kilitler. `replayOperations` karşılaştırmada aynı sistemi kullanır. Açık aralıklı dönemde karşılaştırma devre dışıdır. Kapanıştaki maliyet muhasebe kaydı ve T hesabı hareketi uygulama katmanında yalnızca bir kez eklenir. Dönem içi işlemlerin fiyat/tutar alanları sonradan değiştirilmez; toplamlar dönem sonu satırında sunulur. FIFO/LIFO'da birden çok kalan katman varsa `periodBalanceBody` içinde dönem sonu miktar/fiyat/tutar dökümü gösterilir. Bu bölüm her güncellemede yeniden kurulur; kapanış ve temizleme sonrası katmanlar çoğalmaz veya başka senaryoya taşınmaz.

## Düzeltilen noktalar

- Canlı stok ve yöntem karşılaştırması için ayrı hesaplama uygulamaları kaldırıldı.
- Kullanılmayan durum alanları ve tekrar eden stok tüketimi kaldırıldı.
- Yeni işlem sonrası açık yöntem karşılaştırması otomatik güncellenir.
- Sonuç karşılaştırması, aynı geçmişin iki envanter sistemi ve üç maliyet yöntemindeki altı birleşimini hesaplar. Görünümde envanter sistemleri gruplanır; çıkış maliyeti ve kalan stok değeri ayrı sütunlardadır. Hesaplama yeni durum nesnelerinde yapıldığı için etkin senaryonun stokları ve muhasebe kayıtları değişmez.
- Yetersiz stok ve geçersiz miktar/fiyat, sessizce kırpılmak yerine reddedilir.
- Dar ekranlarda stok tablosu kendi alanında kayar; alt kartlar tek sütuna geçer.
- Durum ve soru güncellemeleri yardımcı teknolojilere bildirilir; klavye odağı görünürdür.

## Sonraki tasarımda kararlaştırılacaklar

Bu sürüm eğitim simülasyonudur. Gerçek stok yönetimine geçiş, çoklu hammadde, manuel işlem girişi, tarih, kalıcı kayıtlar, veri aktarımı veya oturum yönetimi eklenmedi. Yeni tasarım bu kapsam netleştirilerek yapılmalıdır. Gerçek muhasebe kayıtları için sabit ondalık hassasiyet, satır bazında yuvarlama kuralları ve doğrulanmış iş gereksinimleri ayrıca belirlenmelidir.

## Doğrulama

`npm run check`, bilinen FIFO/LIFO/ortalama örneklerini, tam stok tüketimini, çıkış sonrası yeni alışları, borç/alacak dengesini, geçersiz girişleri ve soru üretimini kontrol eder; ardından statik üretim çıktısını derler. Tarayıcı kontrolünde soru üretme, tabloya aktarma, yöntem karşılaştırma, yöntem kilidi, 10 işlem sınırı ve temizleme akışı incelenir.
