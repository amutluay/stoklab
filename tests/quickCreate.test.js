import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuickQuestions, DEFAULT_QUICK_PATTERN, QUICK_PATTERNS } from '../src/domain/quickCreate.js';
import { replayOperations, remainingValue } from '../src/domain/inventory.js';

test('hızlı oluştur varsayılanı GGÇGÇ ve enflasyon açıkken mevcut algoritmayı kullanır', () => {
  assert.equal(DEFAULT_QUICK_PATTERN, 'GGÇGÇ');
  assert.deepEqual(createQuickQuestions(undefined, {}, () => 0), [
    { type: 'in', qty: 50, price: 500 },
    { type: 'in', qty: 50, price: 525 },
    { type: 'out', qty: 70 },
    { type: 'in', qty: 50, price: 551 },
    { type: 'out', qty: 56 },
  ]);
});

for (const pattern of QUICK_PATTERNS) {
  test(`${pattern}: istenen giriş/çıkış sırası ve stok sınırları korunur`, () => {
    const operations = createQuickQuestions(pattern, {}, () => 0.9999);
    assert.equal(operations.map(operation => operation.type === 'in' ? 'G' : 'Ç').join(''), pattern);
    let stock = 0;
    let lastPrice = null;
    for (const operation of operations) {
      if (operation.type === 'in') {
        assert.ok(operation.qty >= 50 && operation.qty <= 150);
        if (lastPrice !== null) assert.equal(operation.price, Math.round(lastPrice * 1.20));
        stock += operation.qty;
        lastPrice = operation.price;
      } else {
        assert.equal(operation.qty, Math.min(stock, Math.max(1, Math.round(stock * 0.70))));
        stock -= operation.qty;
        assert.ok(stock >= 0);
      }
    }
    for (const system of ['perpetual', 'periodic']) {
      for (const method of ['fifo', 'lifo', 'wa']) {
        const inventory = replayOperations(operations, method, system);
        assert.equal(inventory.stockQty, stock);
        assert.ok(Math.abs(inventory.sumInAmt - inventory.sumOutAmt - remainingValue(inventory)) < 1e-6);
      }
    }
  });
}

test('var olan stok ve son alış fiyatından devam eder, seçenekleri değiştirmez', () => {
  const options = { stockQty: 40, lastBuyPrice: 1000, inflation: true };
  const before = structuredClone(options);
  assert.deepEqual(createQuickQuestions('GGÇ', options, () => 0), [
    { type: 'in', qty: 50, price: 1050 },
    { type: 'in', qty: 50, price: 1103 },
    { type: 'out', qty: 98 },
  ]);
  assert.deepEqual(options, before);
});

test('kullanıcı enflasyonu kapatırsa bağımsız fiyat üretimi korunur', () => {
  const operations = createQuickQuestions('GGÇGÇ', { inflation: false, lastBuyPrice: 1000 }, () => 0);
  assert.deepEqual(operations.filter(operation => operation.type === 'in').map(operation => operation.price), [500, 500, 500]);
});

test('tanımsız hızlı oluşturma sıraları reddedilir', () => {
  for (const pattern of ['', 'ÇGG', 'GGX', 'GGG']) assert.throws(() => createQuickQuestions(pattern), RangeError);
});
