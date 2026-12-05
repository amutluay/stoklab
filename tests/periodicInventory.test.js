import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventory, receiveStock, issueStock, remainingValue, closePeriod, replayOperations } from '../src/domain/inventory.js';
import { createJournalEntry } from '../src/domain/accounting.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
// Son alış, iki çıkıştan da sonra gerçekleşir. Dönem sonu havuzuna yine dahildir.
const history = [
  { type: 'in', qty: 100, price: 10 },
  { type: 'out', qty: 60 },
  { type: 'in', qty: 100, price: 20 },
  { type: 'out', qty: 80 },
  { type: 'in', qty: 50, price: 30 },
];

for (const [method, cost, ending] of [
  ['fifo', 1800, 2700], ['lifo', 3300, 1200], ['wa', 2520, 1980],
]) {
  test(`${method}: dönem açıkken çıkış değerlenmez ve alış katmanları tüketilmez`, () => {
    const inventory = createInventory(method, 'periodic');
    receiveStock(inventory, 100, 10);
    const result = issueStock(inventory, 60);
    assert.equal(result.cost, null);
    assert.deepEqual(result.used, []);
    assert.equal(inventory.stockQty, 40);
    assert.equal(inventory.sumOutQty, 60);
    assert.equal(inventory.sumOutAmt, 0);
    assert.deepEqual(inventory.layers, [{ qty: 100, price: 10 }]);
    assert.equal(remainingValue(inventory), null);
  });

  test(`${method}: dönem sonu maliyeti tüm alış havuzundan hesaplanır`, () => {
    const before = structuredClone(history);
    const inventory = replayOperations(history, method, 'periodic');
    assert.equal(inventory.periodClosed, true);
    assert.equal(inventory.stockQty, 110);
    assert.equal(inventory.sumInQty, 250);
    assert.equal(inventory.sumOutQty, 140);
    near(inventory.sumInAmt, 4500);
    near(inventory.sumOutAmt, cost);
    near(remainingValue(inventory), ending);
    near(inventory.sumOutAmt + remainingValue(inventory), inventory.sumInAmt);
    assert.deepEqual(history, before);

    for (const stockType of ['raw', 'merchandise']) {
      const entry = createJournalEntry('out', 5, inventory.sumOutAmt, stockType);
      assert.equal(entry.lines.length, 2);
      near(entry.lines[0].dr, cost);
      near(entry.lines[1].cr, cost);
      assert.ok(entry.lines[0].acc.startsWith(stockType === 'raw' ? '710.' : '621.'));
    }
  });

  test(`${method}: kapanış tekrarlandığında sonuç değişmez; kapalı döneme işlem eklenmez`, () => {
    const inventory = replayOperations(history, method, 'periodic');
    const before = structuredClone(inventory);
    closePeriod(inventory);
    assert.deepEqual(inventory, before);
    assert.throws(() => receiveStock(inventory, 10, 10), /Dönem kapalı/);
    assert.throws(() => issueStock(inventory, 10), /Dönem kapalı/);
    assert.deepEqual(inventory, before);
  });
}

test('LIFO ve AOM dönem sonu sonuçları sürekli envanter hesabına dönüşmez', () => {
  near(replayOperations(history, 'lifo').sumOutAmt, 2200);
  near(replayOperations(history, 'lifo', 'periodic').sumOutAmt, 3300);
  near(replayOperations(history, 'wa').sumOutAmt, 1971.4285714285713);
  near(replayOperations(history, 'wa', 'periodic').sumOutAmt, 2520);
  near(replayOperations(history, 'fifo').sumOutAmt, replayOperations(history, 'fifo', 'periodic').sumOutAmt);
});

test('sonraki alış, daha önceki bir stok aşımını geçerli hale getirmez', () => {
  assert.throws(() => replayOperations([
    { type: 'in', qty: 10, price: 10 },
    { type: 'out', qty: 20 },
    { type: 'in', qty: 100, price: 10 },
  ], 'fifo', 'periodic'), /mevcut stoku aşamaz/);
});

test('çıkışsız ve tamamen tüketilmiş dönemlerde sıfıra bölme olmaz', () => {
  for (const method of ['fifo', 'lifo', 'wa']) {
    const purchases = [{ type: 'in', qty: 10, price: 13 }];
    const noIssue = replayOperations(purchases, method, 'periodic');
    near(noIssue.sumOutAmt, 0);
    near(remainingValue(noIssue), 130);
    const empty = replayOperations([...purchases, { type: 'out', qty: 10 }], method, 'periodic');
    near(empty.sumOutAmt, 130);
    near(remainingValue(empty), 0);
    assert.equal(empty.avgPrice, 0);
    near(remainingValue(replayOperations([], method, 'periodic')), 0);
  }
});

test('geçersiz envanter seçimi ve sürekli envanteri dönem sonu kapatma reddedilir', () => {
  assert.throws(() => createInventory('fifo', 'other'), RangeError);
  assert.throws(() => closePeriod(createInventory()), RangeError);
});
