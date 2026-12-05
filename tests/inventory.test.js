import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventory, receiveStock, issueStock, remainingValue, replayOperations } from '../src/domain/inventory.js';
import { createJournalEntry } from '../src/domain/accounting.js';
import { createPurchaseQuestion, createIssueQuestion } from '../src/domain/questions.js';

const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
const history = [
  { type: 'in', qty: 100, price: 10 },
  { type: 'in', qty: 50, price: 20 },
  { type: 'out', qty: 120 },
];

for (const [method, expectedCost, expectedBalance] of [
  ['fifo', 1400, 600], ['lifo', 1700, 300], ['wa', 1600, 400],
]) {
  test(`${method}: çok katmanlı çıkış maliyeti ve kalan değer`, () => {
    const inventory = replayOperations(history, method);
    assert.equal(inventory.stockQty, 30);
    closeTo(inventory.sumOutAmt, expectedCost);
    closeTo(remainingValue(inventory), expectedBalance);
    closeTo(inventory.sumInAmt, inventory.sumOutAmt + remainingValue(inventory));
  });

  test(`${method}: stok tamamen tüketildikten sonra yeni alış`, () => {
    const inventory = replayOperations(history, method);
    issueStock(inventory, 30);
    closeTo(remainingValue(inventory), 0);
    closeTo(inventory.sumOutAmt, 2000);
    receiveStock(inventory, 10, 25);
    closeTo(issueStock(inventory, 4).cost, 100);
    closeTo(remainingValue(inventory), 150);
  });

  test(`${method}: yetersiz stokta işlem reddedilir ve durum korunur`, () => {
    const inventory = replayOperations(history, method);
    const before = structuredClone(inventory);
    assert.throws(() => issueStock(inventory, 31), RangeError);
    assert.deepEqual(inventory, before);
  });
}

test('hareketli ortalama: çıkıştan sonraki alış yalnızca kalan stokla ağırlıklandırılır', () => {
  const inventory = replayOperations([
    ...history,
    { type: 'in', qty: 30, price: 30 },
    { type: 'out', qty: 15 },
  ], 'wa');
  closeTo(inventory.avgPrice, 1300 / 60);
  closeTo(inventory.sumOutAmt, 1925);
  closeTo(remainingValue(inventory), 975);
});

test('canlı işlemler ve karşılaştırma aynı sonucu verir, geçmiş değiştirilmez', () => {
  const before = structuredClone(history);
  const inventory = createInventory('lifo');
  receiveStock(inventory, 100, 10);
  receiveStock(inventory, 50, 20);
  assert.deepEqual(issueStock(inventory, 120).used, [{ qty: 50, price: 20 }, { qty: 70, price: 10 }]);
  assert.deepEqual(inventory, replayOperations(history, 'lifo'));
  assert.deepEqual(history, before);
});

test('geçersiz miktar ve fiyatlar stoğu değiştirmez', () => {
  for (const invalid of [0, -1, NaN, Infinity, '10']) {
    const inventory = createInventory();
    const before = structuredClone(inventory);
    assert.throws(() => receiveStock(inventory, invalid, 10), RangeError);
    assert.throws(() => receiveStock(inventory, 10, invalid), RangeError);
    assert.throws(() => issueStock(inventory, invalid), RangeError);
    assert.deepEqual(inventory, before);
  }
  assert.throws(() => createInventory('unknown'), RangeError);
});

test('alış ve kullanım yevmiye kayıtlarında borç/alacak eşittir', () => {
  for (const type of ['in', 'out']) {
    const entry = createJournalEntry(type, 1, 1234.56);
    closeTo(entry.lines.reduce((sum, line) => sum + (line.dr || 0) - (line.cr || 0), 0), 0);
  }
  const purchase = createJournalEntry('in', 1, 1000);
  assert.equal(purchase.lines[1].dr, 200);
  assert.equal(purchase.lines[2].cr, 1200);
});

test('enflasyonlu sorular önceki alışa göre yüzde 5–20 artar', () => {
  const options = { inflation: true, lastBuyPrice: 1000 };
  assert.equal(createPurchaseQuestion(options, () => 0).price, 1050);
  assert.equal(createPurchaseQuestion(options, () => 0.9999).price, 1200);
});

test('çıkış sorusu yüzde 70 kullanır, son birimi aşmaz ve boş stokta reddedilir', () => {
  assert.equal(createIssueQuestion(100).qty, 70);
  assert.equal(createIssueQuestion(1).qty, 1);
  assert.throws(() => createIssueQuestion(0), RangeError);
});
