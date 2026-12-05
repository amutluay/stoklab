const STOCK_TYPES = Object.freeze({
  raw: Object.freeze({
    noun: 'hammadde', subject: 'Hammaddeyi',
    inventoryAccount: '150. İlk Madde ve Malzeme',
    costAccount: '710. D. İlk Mad. ve Mlzm. Gideri',
    accountTitle: '150 İLK MADDE VE MALZEME',
    issueLabel: 'Kullanım', issueStatus: 'Çıkış',
    costLabel: 'Kullanım', comparisonHint: 'Kullanım maliyeti ve kalan stok — 6 yöntem',
  }),
  merchandise: Object.freeze({
    noun: 'ticari mal', subject: 'Ticari malı',
    inventoryAccount: '153. Ticari Mallar',
    costAccount: '621. Satılan Ticari Mallar Maliyeti',
    accountTitle: '153 TİCARİ MALLAR',
    issueLabel: 'Satış', issueStatus: 'Satış',
    costLabel: 'Satılan mal maliyeti', comparisonHint: 'Satılan mal maliyeti ve kalan stok — 6 yöntem',
  }),
});

export function getStockType(stockType = 'raw') {
  if (!Object.hasOwn(STOCK_TYPES, stockType)) throw new RangeError('Geçersiz stok türü.');
  return STOCK_TYPES[stockType];
}
