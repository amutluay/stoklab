import { el, setText } from './dom.js';
import { fmtNum, fmtTL, fmtT } from '../shared/format.js';
import { remainingValue, INVENTORY_SYSTEMS } from '../domain/inventory.js';
import { getStockType } from '../domain/stockTypes.js';
import { purchaseQuestionParts, issueQuestionParts } from '../domain/questions.js';
import { QUICK_PATTERNS, DEFAULT_QUICK_PATTERN } from '../domain/quickCreate.js';

export function createRenderer(state){
function renderQuickPatterns(){
  el('quickMenu').innerHTML = QUICK_PATTERNS.map(pattern => {
    const incoming = Array.from(pattern).filter(symbol => symbol === 'G').length;
    return `<button type="button" data-quick-pattern="${pattern}" aria-pressed="false">
      <span><strong>${pattern}</strong><small>${incoming} giriş · ${pattern.length-incoming} çıkış</small></span>
      ${pattern === DEFAULT_QUICK_PATTERN ? '<span class="quickDefault">Varsayılan</span>' : ''}
    </button>`;
  }).join('');
}
function renderQuestion(question){
  const purchase = question.type === 'in';
  const quantity = document.createElement('input');
  quantity.id = 'questionQty';
  quantity.type = 'number';
  quantity.min = '1';
  quantity.step = '1';
  quantity.required = true;
  quantity.value = String(question.qty);
  quantity.className = 'questionInput questionQty';
  quantity.setAttribute('aria-label', purchase ? 'Giriş miktarı' : 'Çıkış miktarı');
  if (!purchase) quantity.max = String(state.stockQty);
  quantity.setAttribute('inputmode', 'numeric');
  quantity.setAttribute('aria-describedby', 'questionError');

  const error = document.createElement('span');
  error.id = 'questionError';
  error.className = 'questionError';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  if (purchase) {
    const price = document.createElement('input');
    price.id = 'questionPrice';
    price.type = 'number';
    price.min = '0.01';
    price.step = '0.01';
    price.required = true;
    price.value = question.price.toFixed(2);
    price.className = 'questionInput questionPrice';
    price.setAttribute('aria-label', 'Birim fiyatı (TL)');
    price.setAttribute('inputmode', 'decimal');
    price.setAttribute('aria-describedby', 'questionError');
    const parts = purchaseQuestionParts(state.stockType);
    el('questionCurrent').replaceChildren(
      document.createTextNode(parts[0]), quantity,
      document.createTextNode(parts[1]), price,
      document.createTextNode(parts[2]), error,
    );
  } else {
    const parts = issueQuestionParts(state.method, state.stockType);
    el('questionCurrent').replaceChildren(
      document.createTextNode(parts[0]), quantity, document.createTextNode(parts[1]), error,
    );
  }
}
function renderStockType(){
  const stock = getStockType(state.stockType);
  setText('stockSubject', stock.subject);
  setText('tAccountTitle', stock.accountTitle);
  setText('issueHeading', `Çıkan (${stock.issueLabel})`);
  setText('comparisonHint', stock.comparisonHint);
}
function renderMethodResults(results){
  const costHeading = state.stockType === 'raw' ? 'Kullanım maliyeti (TL)' : 'Satılan mal maliyeti (TL)';
  const groups = Object.entries(INVENTORY_SYSTEMS).map(([system, label]) => {
    const rows = results.filter(result => result.inventorySystem === system).map((result, index) => {
      const selected = system === state.inventorySystem && result.method === state.method;
      const method = result.method === 'wa'
        ? `AOM (${system === 'periodic' ? 'Dönem sonu' : 'Hareketli'})`
        : result.method.toUpperCase();
      return `<tr data-inventory-system="${system}" data-method="${result.method}"${selected ? ' class="selectedMethod"' : ''}>
        ${index === 0 ? `<th scope="rowgroup" rowspan="3" class="systemHeading">${label}</th>` : ''}
        <th scope="row" class="methodName">${method}${selected ? ' <span class="comparisonBadge">Seçili</span>' : ''}</th>
        <td class="right mono">${fmtTL(result.cost)}</td>
        <td class="right mono">${fmtTL(result.stockValue)}</td>
      </tr>`;
    }).join('');
    return `<tbody>${rows}</tbody>`;
  }).join('');
  el('methodResults').innerHTML = `
    <p class="comparisonSummary">${fmtNum(state.op)} işlem · ${fmtNum(state.sumOutQty)} birim çıkış · ${fmtNum(state.stockQty)} birim kalan</p>
    <div class="tableScroll" role="region" aria-label="Altı yöntemin sonuçları" tabindex="0">
      <table class="comparisonTable">
        <caption class="comparisonCaption">Aynı işlem geçmişine göre altı yöntemin karşılaştırması</caption>
        <thead><tr>
          <th scope="col">Envanter sistemi</th><th scope="col">Maliyet yöntemi</th>
          <th scope="col" class="right">${costHeading}</th><th scope="col" class="right">Kalan stok değeri (TL)</th>
        </tr></thead>
        ${groups}
      </table>
    </div>
    <p class="comparisonNote">Yalnızca tabloya aktarılmış işlemler karşılaştırılır. Aralıklı envanter satırları, aynı geçmişin dönem sonunda değerlenmiş halini gösterir. Seçili yöntem açık maviyle belirtilir.</p>`;
}
function renderMethodTag(){
  const map={fifo:'FIFO', lifo:'LIFO', wa:'Ağırlıklı Ortalama'};
  setText('methodTag', map[state.method]);
}
function renderInventorySystem(){
  const periodic = state.inventorySystem === 'periodic';
  setText('inventoryTag', INVENTORY_SYSTEMS[state.inventorySystem].toLocaleLowerCase('tr-TR'));
  el('method').querySelector('option[value="wa"]').textContent = periodic
    ? 'Ağırlıklı Ortalama (Dönem Sonu)' : 'Ağırlıklı Ortalama (Hareketli)';
  el('btnPeriod').hidden = !periodic;
  el('inventoryHint').hidden = !periodic;
}
function refreshTAccount(){
  const pending = state.inventorySystem === 'periodic' && !state.periodClosed;
  const creditQty = pending ? 0 : state.sumOutQty;
  setText('tDebitSum', `toplam: ${fmtTL(state.sumInAmt)} (${fmtNum(state.sumInQty)}\u00a0br)`);
  setText('tCreditSum', `toplam: ${fmtTL(state.sumOutAmt)} (${fmtNum(creditQty)}\u00a0br)`);
  setText('tBalance', (pending ? 'dönem sonu öncesi (borç): ' : 'kalan (borç): ')+`${fmtTL(state.sumInAmt-state.sumOutAmt)} (${fmtNum(state.sumInQty-creditQty)}\u00a0br)`);
}
function footerRefresh(){
  const periodic = state.inventorySystem === 'periodic';
  const pending = periodic && !state.periodClosed;
  const showLayers = renderPeriodBalance();
  const leftAmt = remainingValue(state);
  const leftPrice = state.stockQty>0 ? ((state.method==='wa')? state.avgPrice : leftAmt/state.stockQty) : 0;

  setText('sumInQty', fmtNum(state.sumInQty));
  setText('sumInAmt', fmtTL(state.sumInAmt));
  const totalPrefix = periodic && state.periodClosed ? 'T: ' : '';
  setText('sumOutQty', totalPrefix+fmtNum(state.sumOutQty));
  setText('sumOutPrice', periodic && state.periodClosed && state.method === 'wa' ? fmtTL(state.sumOutQty ? state.sumOutAmt/state.sumOutQty : 0) : '');
  setText('sumOutAmt', pending ? '—' : fmtTL(state.sumOutAmt));
  setText('sumLeftQty', totalPrefix+fmtNum(state.stockQty));
  setText('sumLeftPrice', pending ? '—' : showLayers ? '' : fmtTL(leftPrice));
  setText('sumLeftAmt', pending ? '—' : fmtTL(leftAmt));
  setText('stockSummaryLabel', periodic && state.periodClosed ? 'Dönem Sonu' : 'Toplam');
  setText('inventoryHint', pending
    ? 'Çıkış ve kalan miktarları izlenir; tutarlar “Dönemi Hesapla” ile bulunur. T hesabı dönem sonu kaydı öncesindeki bakiyeyi gösterir.'
    : showLayers
      ? 'Dönem sonu kalan stok, miktar ve alış fiyatlarıyla katmanlı gösterilir. Son satır toplam miktar ve maliyetleri içerir.'
      : state.method === 'wa'
        ? 'Dönem kapandı. Son satır toplam maliyetleri ve ağırlıklı ortalama birim maliyeti gösterir.'
        : 'Dönem kapandı. Son satır toplam miktar ve maliyetleri gösterir; kalan fiyatı elde kalan katmanın alış fiyatıdır.');
  refreshTAccount();
}
function renderPeriodBalance(){
  el('periodBalanceBody').replaceChildren();
  if (state.inventorySystem !== 'periodic' || !state.periodClosed || state.method === 'wa' || state.layers.length <= 1) return false;
  state.layers.forEach((layer, index) => addRow({
    no: index === 0 ? 'Kalan' : '', periodBalance: true,
    leftQty: fmtNum(layer.qty), leftPrice: fmtTL(layer.price), leftAmt: fmtTL(layer.qty * layer.price),
  }, 'periodBalanceBody'));
  return true;
}
function addRow(c, target = 'stockBody'){
  const tr=document.createElement('tr');
  tr.className=c.periodBalance ? 'periodBalanceLayer' : state.op % 2 === 1 ? 'operationOdd' : 'operationEven';
  if(c.operationStart) tr.classList.add('operationStart');
  if(c.operationEnd) tr.classList.add('operationEnd');
  tr.innerHTML=`
    <td class="mono">${c.no??''}</td>
    <td class="right mono gstart">${c.inQty??''}</td>
    <td class="right mono">${c.inPrice??''}</td>
    <td class="right mono gend">${c.inAmt??''}</td>
    <td class="right mono gstart">${c.outQty??''}</td>
    <td class="right mono">${c.outPrice??''}</td>
    <td class="right mono gend">${c.outAmt??''}</td>
    <td class="right mono gstart">${c.leftQty??''}</td>
    <td class="right mono">${c.leftPrice??''}</td>
    <td class="right mono gend">${c.leftAmt??''}</td>`;
  if(c.outTotal) [4,5,6].forEach(index=>tr.cells[index].classList.add('subtotal'));
  if(c.leftTotal) [7,8,9].forEach(index=>tr.cells[index].classList.add('subtotal'));
  el(target).appendChild(tr);
}
/* ========= Muhasebe & T-Hesabı ========= */
function renderJournal(entry){
  const wrap=document.createElement('div');
  wrap.className='jwrap';
  const stockAccount = getStockType(entry.stockType).inventoryAccount;

  const rows = entry.lines.map(l=>{
    const isCR = !!l.cr;
    const account = l.acc === stockAccount && Number.isFinite(entry.qty)
      ? `${l.acc} (${fmtNum(entry.qty)} birim)` : l.acc;
    const name = isCR ? `<span class="indentCR">${account}</span>` : account;
    const dr = l.dr? fmtTL(l.dr):'';
    const cr = l.cr? fmtTL(l.cr):'';
    return `<tr><td>${name}</td><td class="right mono">${dr}</td><td class="right mono">${cr}</td></tr>`;
  }).join('');
  wrap.innerHTML = `<table class="jtable">
    <colgroup><col><col class="jamount"><col class="jamount"></colgroup>
    <thead><tr>
      <th scope="col"><div class="jaccountHeading">
        <span>Hesap</span>
        <span>${entry.periodEnd ? `Dönem Sonu ${getStockType(entry.stockType).issueLabel} Maliyeti` : entry.type==='in' ? `Alış (İşlem ${entry.no})` : `${getStockType(entry.stockType).issueLabel} (İşlem ${entry.no})`}</span>
      </div></th>
      <th scope="col" class="right">BORÇ</th>
      <th scope="col" class="right">ALACAK</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
  el('entries').appendChild(wrap);
}
function pushT(side,no,qty,amt){
  const row=document.createElement('div');
  row.className='trow';
  const text = `(${no}) ${fmtTL(amt)} (${fmtNum(qty)}\u00a0br)`;
  const left  = side==='B' ? text : '';
  const right = side==='A' ? text : '';
  row.innerHTML=`<div class="tcolL tmono">${left}</div><div class="tmono tright">${right}</div>`;
  el('tRows').appendChild(row);

  refreshTAccount();
}

function renderStockOperation(question, amount, used = []) {
  const incoming = question.type === 'in' ? [{
    inQty: fmtNum(question.qty), inPrice: fmtTL(question.price), inAmt: fmtTL(amount),
  }] : [];
  if (state.inventorySystem === 'periodic') {
    addRow({
      no: state.op, ...incoming[0],
      outQty: question.type === 'out' ? fmtNum(question.qty) : '',
      leftQty: fmtNum(state.stockQty), operationStart: true, operationEnd: true,
    });
    return;
  }
  const outgoing = used.map(layer => ({
    outQty: fmtNum(layer.qty), outPrice: fmtTL(layer.price), outAmt: fmtTL(layer.qty * layer.price),
  }));
  if (outgoing.length > 1) {
    outgoing.push({ outQty: 'T: ' + fmtNum(question.qty), outAmt: fmtT(amount), outTotal: true });
  }

  if (state.method === 'wa') {
    addRow({
      no: state.op, ...incoming[0], ...outgoing[0],
      leftQty: fmtNum(state.stockQty), leftPrice: fmtTL(state.avgPrice), leftAmt: fmtTL(remainingValue(state)),
      operationStart: true, operationEnd: true,
    });
    return;
  }

  const remaining = state.layers.length === 0
    ? [{ leftQty: '0', leftPrice: fmtTL(0), leftAmt: fmtTL(0) }]
    : state.layers.map(layer => ({
      leftQty: fmtNum(layer.qty), leftPrice: fmtTL(layer.price), leftAmt: fmtTL(layer.qty * layer.price),
    }));
  if (remaining.length > 1) {
    remaining.push({ leftQty: 'T: ' + fmtNum(state.stockQty), leftAmt: fmtT(remainingValue(state)), leftTotal: true });
  }

  // Her bölüm işlem satırından başlar ve kendi satır sayısı kadar devam eder.
  const rowCount = Math.max(incoming.length, outgoing.length, remaining.length);
  for (let index = 0; index < rowCount; index += 1) {
    addRow({
      no: index === 0 ? state.op : '', ...incoming[index], ...outgoing[index], ...remaining[index],
      operationStart: index === 0, operationEnd: index === rowCount - 1,
    });
  }
}

function appendQuestionToLog(no,text){
  const li=document.createElement('div');
  li.className='qitem';
  li.textContent=`(${no}) ${text}`;
  el('questionLog').appendChild(li);
  return li;
}

function clearQLogHighlights(){
  document.querySelectorAll('#questionLog .qitem.active').forEach(node=>node.classList.remove('active'));
}

return { renderQuickPatterns, renderQuestion, renderMethodResults, renderStockType, renderInventorySystem, renderMethodTag, footerRefresh, renderStockOperation, renderJournal, pushT, appendQuestionToLog, clearQLogHighlights };
}
