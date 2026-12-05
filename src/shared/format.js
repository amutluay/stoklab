const currency = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('tr-TR');
export const fmtNum = value => number.format(value);
export const fmtTL = value => currency.format(value);
export const fmtT = value => 'T: ' + fmtTL(value);
