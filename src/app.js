import { createInventory, issueStock, receiveStock, replayOperations, closePeriod, remainingValue, METHODS, INVENTORY_SYSTEMS } from './domain/inventory.js';
import { createJournalEntry } from './domain/accounting.js';
import { getStockType } from './domain/stockTypes.js';
import { createPurchaseQuestion, createIssueQuestion, questionText } from './domain/questions.js';
import { createQuickQuestions, QUICK_PATTERNS, DEFAULT_QUICK_PATTERN } from './domain/quickCreate.js';
import { fmtNum } from './shared/format.js';
import { el, setText, enable, pill } from './ui/dom.js';
import { createRenderer } from './ui/render.js';

const MAX_OPERATIONS = 10;

export function initApp() {
  const state = {};
  const view = createRenderer(state);
  let quickPattern = DEFAULT_QUICK_PATTERN;
  let titleBeforePrint = null;
  view.renderQuickPatterns();

  function selectionTitleParts() {
    const stockName = el('stockType').selectedOptions[0].textContent.trim();
    return [stockName, INVENTORY_SYSTEMS[state.inventorySystem], METHODS[state.method]];
  }

  function preparePrintTitle() {
    titleBeforePrint ??= document.title;
    document.title = ['StokLab', ...selectionTitleParts()].join(' - ');
  }

  function closeQuickMenu() {
    el('quickMenu').hidden = true;
    el('btnQuickMenu').setAttribute('aria-expanded', 'false');
  }

  function updateQuickControls() {
    const remaining = MAX_OPERATIONS - state.op;
    const available = !state.current && !state.periodClosed;
    enable('btnQuickCreate', available && quickPattern.length <= remaining);
    enable('btnQuickMenu', available && QUICK_PATTERNS.some(pattern => pattern.length <= remaining));
    for (const option of el('quickMenu').querySelectorAll('[data-quick-pattern]')) {
      option.disabled = !available || option.dataset.quickPattern.length > remaining;
      option.setAttribute('aria-pressed', String(option.dataset.quickPattern === quickPattern));
    }
    el('btnQuickCreate').title = state.current
      ? 'Önce bekleyen soruyu tabloya aktarın.'
      : state.periodClosed
        ? 'Yeni hızlı senaryo için “Temizle”yi kullanın.'
        : !QUICK_PATTERNS.some(pattern => pattern.length <= remaining)
          ? 'Yeni hızlı senaryo için “Temizle”yi kullanın; işlem hakkı yetersiz.'
          : quickPattern.length > remaining
            ? 'Seçili sıra için işlem hakkı yetersiz. Menüden daha kısa bir sıra seçebilirsiniz.'
            : 'Soruları oluştur ve tabloya aktar';
    if (el('btnQuickMenu').disabled) closeQuickMenu();
  }

  function quickCreate(pattern = quickPattern) {
    if (!QUICK_PATTERNS.includes(pattern) || state.current || state.periodClosed || state.op + pattern.length > MAX_OPERATIONS) return;
    const questions = createQuickQuestions(pattern, state);
    quickPattern = pattern;
    closeQuickMenu();
    state.selectionUnlocked = false;
    state.periodCalculated = false;
    view.clearQLogHighlights();
    let lastLog;
    for (const question of questions) {
      lastLog = renderRecordedOperation(question);
      state.history.push({ ...question });
    }
    lastLog?.classList.add('active');
    el('questionCurrent').classList.remove('active');
    view.footerRefresh();
    if (state.resultsVisible) showMethodResults();
    showNextStepMessage();
    updateControls();
    pill(`${pattern}: ${questions.length} soru oluşturuldu ve aktarıldı`);
  }

  function validateQuestionInputs() {
    if (!state.current) return true;
    const quantity = el('questionQty');
    const exceedsStock = state.current.type === 'out' && quantity.valueAsNumber > state.stockQty;
    const validQuantity = quantity.validity.valid && Number.isSafeInteger(quantity.valueAsNumber) && quantity.valueAsNumber > 0 && !exceedsStock;
    let message = '';
    if (exceedsStock) message = `Çıkış miktarı mevcut stoku aşamaz. En fazla ${fmtNum(state.stockQty)} birim girin.`;
    else if (!validQuantity) message = 'Miktar için 1 veya daha büyük bir tam sayı girin.';
    if (state.current.type === 'in') {
      const price = el('questionPrice');
      const validPrice = price.validity.valid && Number.isFinite(price.valueAsNumber);
      if (!message && !validPrice) message = 'Birim fiyatını en az 0,01 ve en fazla iki ondalık basamakla girin.';
      else if (!message && !Number.isFinite(state.sumInAmt + quantity.valueAsNumber * price.valueAsNumber)) message = 'Miktar ve fiyat daha küçük sayılar olmalıdır.';
      price.setAttribute('aria-invalid', String(!validPrice));
    }
    quantity.setAttribute('aria-invalid', String(!validQuantity));
    setText('questionError', message);
    el('questionError').hidden = !message;
    return !message;
  }

  function updateControls() {
    const canSelect = !state.current && (state.op === 0 || state.selectionUnlocked);
    enable('method', canSelect);
    enable('stockType', canSelect);
    enable('inventorySystem', canSelect);
    enable('btnChangeMethod', state.op > 0 && !state.current);
    setText('btnChangeMethod', state.selectionUnlocked ? 'Seçimi Tamamla' : 'Yöntem Değiştir');
    el('btnChangeMethod').setAttribute('aria-pressed', String(state.selectionUnlocked));
    el('btnChangeMethod').title = state.current ? 'Önce bekleyen soruyu tabloya aktarın.' : '';
    setText('stockTypeHint', state.selectionUnlocked
      ? 'Seçimler açık. Değişiklikler aynı işlem geçmişine hemen uygulanır.'
      : 'İşlemleri koruyarak seçimleri değiştirmek için “Yöntem Değiştir”i kullanın.');
    enable('btnApply', Boolean(state.current) && validateQuestionInputs());
    enable('btnIn', !state.current && !state.periodClosed && state.op < MAX_OPERATIONS);
    enable('btnOut', !state.current && !state.periodClosed && state.stockQty > 0 && state.op < MAX_OPERATIONS);
    enable('btnPeriod', state.inventorySystem === 'periodic' && !state.current && !state.periodClosed && state.sumOutQty > 0);
    enable('btnSim', state.inventorySystem !== 'periodic' || state.periodClosed);
    enable('inflation', !state.periodClosed);
    updateQuickControls();
  }

  function initializeScenario({ history = [], selectionUnlocked = false, periodCalculated = false, resultsVisible = false } = {}) {
    Object.assign(state, createInventory(el('method').value, el('inventorySystem').value), {
      op: 0, current: null, history, lastBuyPrice: null,
      selectionUnlocked, periodCalculated, resultsVisible,
      inflation: el('inflation').checked,
      stockType: el('stockType').value,
    });
    const title = ['StokLab — Stok Takip Programı', ...selectionTitleParts()].join(' · ');
    setText('appTitle', title);
    document.title = title;
    for (const id of ['stockBody', 'periodBalanceBody', 'entries', 'tRows', 'questionLog']) el(id).replaceChildren();
    setText('tDebitSum', 'toplam: 0,00');
    setText('tCreditSum', 'toplam: 0,00');
    setText('tBalance', 'kalan (borç): 0,00');
    setText('questionCurrent', 'Henüz soru yok. “Giriş Sorusu” ile başlayın.');
    el('questionCurrent').classList.remove('active');
    setText('methodResults', '');
    view.renderMethodTag();
    view.renderStockType();
    view.renderInventorySystem();
    view.footerRefresh();
  }

  function resetAll() {
    closeQuickMenu();
    initializeScenario();
    updateControls();
    pill('Hazır');
  }

  function renderRecordedOperation(question) {
    let amount;
    let used;
    if (question.type === 'in') {
      amount = receiveStock(state, question.qty, question.price);
      state.lastBuyPrice = question.price;
    } else {
      ({ cost: amount, used } = issueStock(state, question.qty));
    }
    state.op += 1;
    const logItem = view.appendQuestionToLog(state.op, questionText(question, state.method, state.stockType));
    view.renderStockOperation(question, amount, used);
    if (state.inventorySystem !== 'periodic' || question.type === 'in') {
      view.renderJournal({ ...createJournalEntry(question.type, state.op, amount, state.stockType), qty: question.qty });
      view.pushT(question.type === 'in' ? 'B' : 'A', state.op, question.qty, amount);
    }
    return logItem;
  }

  function renderPeriodEnd() {
    closePeriod(state);
    if (state.sumOutQty > 0) {
      const entry = createJournalEntry('out', state.op, state.sumOutAmt, state.stockType);
      view.renderJournal({ ...entry, periodEnd: true, qty: state.sumOutQty });
      view.pushT('A', 'Dönem sonu', state.sumOutQty, state.sumOutAmt);
    }
  }

  function rebuildScenario() {
    const preserved = {
      history: state.history.map(operation => ({ ...operation })),
      selectionUnlocked: state.selectionUnlocked,
      periodCalculated: state.periodCalculated,
      resultsVisible: state.resultsVisible,
    };
    initializeScenario(preserved);
    for (const operation of state.history) renderRecordedOperation(operation);
    el('questionLog').lastElementChild?.classList.add('active');
    if (state.inventorySystem === 'periodic' && state.periodCalculated && state.sumOutQty > 0) renderPeriodEnd();
    view.footerRefresh();
    updateControls();
    if (state.resultsVisible) showMethodResults();
    showNextStepMessage();
    pill(`${state.op} işlem yeni seçimlere göre hesaplandı`);
  }

  function changeSelection() {
    if (state.current || (state.op > 0 && !state.selectionUnlocked)) return;
    if (state.op === 0) resetAll();
    else rebuildScenario();
  }

  function toggleSelection() {
    if (state.current || state.op === 0) return;
    state.selectionUnlocked = !state.selectionUnlocked;
    updateControls();
    pill(state.selectionUnlocked ? 'Seçimler açık — işlem geçmişi korunuyor' : 'Seçimler tamamlandı');
    if (state.selectionUnlocked) el('stockType').focus();
  }

  function showNextStepMessage() {
    setText('questionCurrent', state.periodClosed
      ? 'Dönem hesaplandı. Aynı işlemleri başka yöntemle görmek için “Yöntem Değiştir”i kullanın.'
      : state.op === MAX_OPERATIONS
        ? state.inventorySystem === 'periodic'
          ? state.sumOutQty > 0
            ? '10 işlem tamamlandı. “Dönemi Hesapla” ile kapatabilir veya “Yöntem Değiştir” ile karşılaştırabilirsiniz.'
            : '10 işlem tamamlandı. Çıkış aktarılmadığı için dönem hesaplanamaz. “Temizle” ile yeniden başlayın.'
          : '10 işlem tamamlandı. Aynı işlemleri başka yöntemle görmek için “Yöntem Değiştir”i kullanın.'
        : 'Yeni bir soru için “Giriş Sorusu” veya “Çıkış Sorusu”na tıklayın.');
  }

  function prepareQuestion(type) {
    if (state.current || state.periodClosed || state.op >= MAX_OPERATIONS) return;
    if (type === 'out' && state.stockQty <= 0) return;
    state.selectionUnlocked = false;
    state.current = type === 'in' ? createPurchaseQuestion(state) : createIssueQuestion(state.stockQty);
    view.renderQuestion(state.current);
    el('questionCurrent').classList.add('active');
    view.clearQLogHighlights();
    updateControls();
    pill(type === 'in' ? 'Bekleyen soru: Alış' : `Bekleyen soru: ${getStockType(state.stockType).issueStatus}`);
  }

  function applyQuestion() {
    if (!state.current || state.periodClosed) return;
    if (!validateQuestionInputs()) {
      updateControls();
      return;
    }
    const question = state.current;
    question.qty = el('questionQty').valueAsNumber;
    if (question.type === 'in') {
      question.price = el('questionPrice').valueAsNumber;
    }
    state.current = null;
    renderRecordedOperation(question).classList.add('active');
    state.history.push({ ...question });
    state.periodCalculated = false;
    el('questionCurrent').classList.remove('active');
    view.footerRefresh();
    // Yeni işlemden sonra eski karşılaştırma tutarlarını ekranda bırakma.
    if (state.resultsVisible) showMethodResults();
    showNextStepMessage();
    updateControls();
    pill(`İşlem ${state.op}: ${question.type === 'in' ? 'Alış' : getStockType(state.stockType).issueStatus} uygulandı`);
  }

  function showMethodResults() {
    state.resultsVisible = true;
    if (state.inventorySystem === 'periodic' && !state.periodClosed) {
      setText('methodResults', 'Karşılaştırmayı görmek için “Dönemi Hesapla” ile dönemi kapatın.');
      return;
    }
    if (state.history.length === 0) {
      setText('methodResults', 'Henüz işlem yok.');
      return;
    }
    const results = Object.keys(INVENTORY_SYSTEMS).flatMap(inventorySystem =>
      Object.keys(METHODS).map(method => {
        const inventory = replayOperations(state.history, method, inventorySystem);
        return { inventorySystem, method, cost: inventory.sumOutAmt, stockValue: remainingValue(inventory) };
      }),
    );
    view.renderMethodResults(results);
  }

  function finishPeriod() {
    if (state.inventorySystem !== 'periodic' || state.periodClosed || state.current || state.sumOutQty <= 0) return;
    state.selectionUnlocked = false;
    state.periodCalculated = true;
    renderPeriodEnd();
    view.footerRefresh();
    updateControls();
    showMethodResults();
    showNextStepMessage();
    pill('Dönem sonu hesaplandı');
  }

  el('inflation').addEventListener('change', () => { state.inflation = el('inflation').checked; });
  el('btnQuickCreate').addEventListener('click', () => quickCreate());
  el('btnQuickMenu').addEventListener('click', () => {
    const open = el('quickMenu').hidden;
    el('quickMenu').hidden = !open;
    el('btnQuickMenu').setAttribute('aria-expanded', String(open));
  });
  el('quickMenu').addEventListener('click', event => {
    const option = event.target.closest('button[data-quick-pattern]');
    if (option && !option.disabled) quickCreate(option.dataset.quickPattern);
  });
  document.addEventListener('click', event => {
    if (!el('quickSplit').contains(event.target)) closeQuickMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !el('quickMenu').hidden) {
      closeQuickMenu();
      el('btnQuickMenu').focus();
    }
  });
  el('stockType').addEventListener('change', changeSelection);
  el('method').addEventListener('change', changeSelection);
  el('inventorySystem').addEventListener('change', changeSelection);
  el('btnChangeMethod').addEventListener('click', toggleSelection);
  el('btnIn').addEventListener('click', () => prepareQuestion('in'));
  el('btnOut').addEventListener('click', () => prepareQuestion('out'));
  el('btnApply').addEventListener('click', applyQuestion);
  el('btnReset').addEventListener('click', resetAll);
  window.addEventListener('beforeprint', preparePrintTitle);
  window.addEventListener('afterprint', () => {
    if (titleBeforePrint !== null) {
      document.title = titleBeforePrint;
      titleBeforePrint = null;
    }
  });
  el('btnPrint').addEventListener('click', () => {
    preparePrintTitle();
    window.print();
  });
  el('btnSim').addEventListener('click', showMethodResults);
  el('btnPeriod').addEventListener('click', finishPeriod);
  el('questionCurrent').addEventListener('input', () => {
    if (state.current) updateControls();
  });
  resetAll();
}
