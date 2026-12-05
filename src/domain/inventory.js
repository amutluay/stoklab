export const METHODS = Object.freeze({ fifo: 'FIFO', lifo: 'LIFO', wa: 'Ağırlıklı Ortalama' });
export const INVENTORY_SYSTEMS = Object.freeze({ perpetual: 'Sürekli Envanter', periodic: 'Aralıklı Envanter' });

function positive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} pozitif bir sayı olmalıdır.`);
}

export function createInventory(method = 'fifo', inventorySystem = 'perpetual') {
  if (!Object.hasOwn(METHODS, method)) throw new RangeError('Geçersiz stok yöntemi.');
  if (!Object.hasOwn(INVENTORY_SYSTEMS, inventorySystem)) throw new RangeError('Geçersiz envanter sistemi.');
  return {
    inventorySystem, periodClosed: false,
    method, layers: [], stockQty: 0, avgPrice: 0,
    sumInQty: 0, sumInAmt: 0, sumOutQty: 0, sumOutAmt: 0,
  };
}

export function remainingValue(inventory) {
  if (inventory.inventorySystem === 'periodic' && !inventory.periodClosed) return null;
  return inventory.method === 'wa'
    ? inventory.stockQty * inventory.avgPrice
    : inventory.layers.reduce((sum, layer) => sum + layer.qty * layer.price, 0);
}

export function receiveStock(inventory, qty, price) {
  if (inventory.periodClosed) throw new RangeError('Dönem kapalı; önce yeni senaryo başlatın.');
  positive(qty, 'Miktar');
  positive(price, 'Fiyat');
  const amount = qty * price;
  const previousValue = remainingValue(inventory);
  inventory.stockQty += qty;
  inventory.sumInQty += qty;
  inventory.sumInAmt += amount;
  if (inventory.inventorySystem === 'periodic') {
    inventory.layers.push({ qty, price });
  } else if (inventory.method === 'wa') {
    inventory.avgPrice = (previousValue + amount) / inventory.stockQty;
  } else {
    inventory.layers.push({ qty, price });
  }
  return amount;
}

export function issueStock(inventory, qty) {
  if (inventory.periodClosed) throw new RangeError('Dönem kapalı; önce yeni senaryo başlatın.');
  positive(qty, 'Miktar');
  if (qty > inventory.stockQty) throw new RangeError('Çıkış miktarı mevcut stoku aşamaz.');
  if (inventory.inventorySystem === 'periodic') {
    inventory.stockQty -= qty;
    inventory.sumOutQty += qty;
    return { used: [], cost: null };
  }
  const used = [];
  let cost = 0;
  if (inventory.method === 'wa') {
    used.push({ qty, price: inventory.avgPrice });
    cost = qty * inventory.avgPrice;
  } else {
    let need = qty;
    while (need > 0) {
      const index = inventory.method === 'fifo' ? 0 : inventory.layers.length - 1;
      const layer = inventory.layers[index];
      const take = Math.min(need, layer.qty);
      used.push({ qty: take, price: layer.price });
      cost += take * layer.price;
      layer.qty -= take;
      if (layer.qty === 0) inventory.layers.splice(index, 1);
      need -= take;
    }
  }
  inventory.stockQty -= qty;
  inventory.sumOutQty += qty;
  inventory.sumOutAmt += cost;
  if (inventory.stockQty === 0) inventory.avgPrice = 0;
  return { used, cost };
}

// Ekrandaki işlemler ve yöntem karşılaştırması aynı hesaplama motorunu kullanır.
export function replayOperations(history, method, inventorySystem = 'perpetual') {
  const inventory = createInventory(method, inventorySystem);
  for (const operation of history) {
    if (operation.type === 'in') receiveStock(inventory, operation.qty, operation.price);
    else if (operation.type === 'out') issueStock(inventory, operation.qty);
    else throw new RangeError('Geçersiz işlem türü.');
  }
  return inventorySystem === 'periodic' ? closePeriod(inventory) : inventory;
}

// Dönemin tüm alışları tek havuzdur; çıkışlar bu havuzdan bir kez değerlenir.
export function closePeriod(inventory) {
  if (inventory.inventorySystem !== 'periodic') throw new RangeError('Dönem sonu hesabı aralıklı envantere aittir.');
  if (inventory.periodClosed) return inventory;
  const valued = createInventory(inventory.method);
  for (const layer of inventory.layers) receiveStock(valued, layer.qty, layer.price);
  if (inventory.sumOutQty > 0) issueStock(valued, inventory.sumOutQty);
  Object.assign(inventory, valued, { inventorySystem: 'periodic', periodClosed: true });
  return inventory;
}
