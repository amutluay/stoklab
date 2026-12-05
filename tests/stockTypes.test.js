import test from 'node:test';
import assert from 'node:assert/strict';
import { createJournalEntry } from '../src/domain/accounting.js';
import { questionText } from '../src/domain/questions.js';
import { replayOperations, remainingValue } from '../src/domain/inventory.js';
import { getStockType } from '../src/domain/stockTypes.js';

for (const [stockType, inventoryCode, costCode] of [
  ['raw', '150.', '710.'], ['merchandise', '153.', '621.'],
]) {
  test(`${stockType}: alış ve çıkış hesapları üç yöntemde doğru ve dengelidir`, () => {
    const purchase = createJournalEntry('in', 1, 1000, stockType);
    assert.ok(purchase.lines[0].acc.startsWith(inventoryCode));
    assert.equal(purchase.lines[0].dr, 1000);
    assert.deepEqual(purchase.lines.slice(1), [
      { acc: '191. İndirilecek KDV', dr: 200 },
      { acc: '320. Satıcılar', cr: 1200 },
    ]);
    assert.ok(getStockType(stockType).accountTitle.startsWith(inventoryCode.slice(0, 3)));

    const history = [
      { type: 'in', qty: 100, price: 10 },
      { type: 'in', qty: 50, price: 20 },
      { type: 'out', qty: 120 },
    ];
    for (const [method, expectedCost] of [['fifo', 1400], ['lifo', 1700], ['wa', 1600]]) {
      const inventory = replayOperations(history, method);
      const entry = createJournalEntry('out', 3, inventory.sumOutAmt, stockType);
      assert.ok(entry.lines[0].acc.startsWith(costCode));
      assert.ok(entry.lines[1].acc.startsWith(inventoryCode));
      assert.ok(Math.abs(entry.lines[0].dr - expectedCost) < 1e-8);
      assert.equal(entry.lines[0].dr, entry.lines[1].cr);
      assert.ok(Math.abs(inventory.sumInAmt - inventory.sumOutAmt - remainingValue(inventory)) < 1e-8);
    }
  });
}

test('hammadde varsayılan kalır; üretim metni ve 150/710 hesapları korunur', () => {
  const text = questionText({ type: 'out', qty: 70 }, 'fifo');
  assert.match(text, /Üretimde kullanılmak üzere depodan 70 birim hammadde çekilmiştir/);
  assert.match(questionText({ type: 'in', qty: 100, price: 10 }, 'fifo'), /100 birim hammadde/);
  assert.match(createJournalEntry('out', 1, 500).lines[0].acc, /^710\./);
  assert.match(createJournalEntry('out', 1, 500).lines[1].acc, /^150\./);
});

test('ticari mal soruları alış ve satış anlatır, üretim veya hammadde metni içermez', () => {
  for (const method of ['fifo', 'lifo', 'wa']) {
    const purchase = questionText({ type: 'in', qty: 100, price: 10 }, method, 'merchandise');
    const sale = questionText({ type: 'out', qty: 70 }, method, 'merchandise');
    assert.match(purchase, /100 birim ticari mal/);
    assert.match(purchase, /veresiye satın alınmıştır/);
    assert.match(sale, /^70 birim ticari mal satılmıştır/);
    assert.doesNotMatch(purchase + sale, /hammadde|Üretimde|çekilmiştir/);
  }
});

test('bilinmeyen stok türü yanlış hesaplara düşmek yerine reddedilir', () => {
  assert.throws(() => getStockType('other'), RangeError);
  assert.throws(() => createJournalEntry('in', 1, 100, 'other'), RangeError);
  assert.throws(() => questionText({ type: 'out', qty: 1 }, 'fifo', 'other'), RangeError);
});
