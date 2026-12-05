import { createPurchaseQuestion, createIssueQuestion } from './questions.js';

export const DEFAULT_QUICK_PATTERN = 'GGÇGÇ';
export const QUICK_PATTERNS = Object.freeze(['GGÇGÇ', 'GGÇ', 'GGÇÇGÇ', 'GGGÇÇ', 'GGÇÇGGÇÇ']);

export function createQuickQuestions(pattern = DEFAULT_QUICK_PATTERN, options = {}, random = Math.random) {
  if (!QUICK_PATTERNS.includes(pattern)) throw new RangeError('Geçersiz hızlı oluşturma sırası.');
  const pending = {
    stockQty: options.stockQty ?? 0,
    lastBuyPrice: options.lastBuyPrice ?? null,
    inflation: options.inflation ?? true,
  };
  return Array.from(pattern, symbol => {
    if (symbol === 'G') {
      const question = createPurchaseQuestion(pending, random);
      pending.stockQty += question.qty;
      pending.lastBuyPrice = question.price;
      return question;
    }
    const question = createIssueQuestion(pending.stockQty);
    pending.stockQty -= question.qty;
    return question;
  });
}
