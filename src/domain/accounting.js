import { getStockType } from './stockTypes.js';

export const VAT_RATE = 0.20;

// Eğitim senaryosundaki oran; güncel mevzuat veya canlı muhasebe servisi değildir.
export function createJournalEntry(type, no, amount, stockType = 'raw') {
  const stock = getStockType(stockType);
  if (type === 'in') {
    return { no, type, stockType, lines: [
      { acc: stock.inventoryAccount, dr: amount },
      { acc: '191. İndirilecek KDV', dr: amount * VAT_RATE },
      { acc: '320. Satıcılar', cr: amount * (1 + VAT_RATE) },
    ] };
  }
  if (type === 'out') {
    return { no, type, stockType, lines: [
      { acc: stock.costAccount, dr: amount },
      { acc: stock.inventoryAccount, cr: amount },
    ] };
  }
  throw new RangeError('Geçersiz işlem türü.');
}

