import { METHODS } from './inventory.js';
import { getStockType } from './stockTypes.js';
import { fmtNum, fmtTL } from '../shared/format.js';

const randomInteger = (min, max, random) => Math.floor(random() * (max - min + 1)) + min;

export function createPurchaseQuestion({ inflation, lastBuyPrice }, random = Math.random) {
  const qty = randomInteger(50, 150, random);
  const price = inflation && lastBuyPrice !== null
    ? Math.round(lastBuyPrice * (1 + randomInteger(5, 20, random) / 100))
    : randomInteger(500, 1500, random);
  return { type: 'in', qty, price };
}

export function createIssueQuestion(stockQty) {
  if (stockQty <= 0) throw new RangeError('Stok yok, önce alış yapın.');
  return { type: 'out', qty: Math.min(stockQty, Math.max(1, Math.round(stockQty * 0.70))) };
}

export function purchaseQuestionParts(stockType = 'raw') {
  return [
    'Satıcıdan, ',
    ` birim ${getStockType(stockType).noun} birim fiyatı `,
    ' +%20 KDV bedelle veresiye satın alınmıştır.',
  ];
}

export function issueQuestionParts(method, stockType = 'raw') {
  getStockType(stockType);
  return stockType === 'merchandise'
    ? ['', ` birim ticari mal satılmıştır. Yöntem: ${METHODS[method]}.`]
    : ['Üretimde kullanılmak üzere depodan ', ` birim hammadde çekilmiştir. Yöntem: ${METHODS[method]}.`];
}

export function questionText(question, method, stockType = 'raw') {
  if (question.type === 'in') {
    const parts = purchaseQuestionParts(stockType);
    return `${parts[0]}${fmtNum(question.qty)}${parts[1]}${fmtTL(question.price)}${parts[2]}`;
  }
  const parts = issueQuestionParts(method, stockType);
  return `${parts[0]}${fmtNum(question.qty)}${parts[1]}`;
}
