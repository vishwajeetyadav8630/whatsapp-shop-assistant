import { readFileSync } from 'node:fs';

export function loadBusiness(path = new URL('../business.json', import.meta.url)) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function formatRupees(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

export function menuText(business) {
  const lines = business.menu.map(
    (row) => `${row.item} - ${formatRupees(row.price)} ${row.unit}`
  );
  return [`${business.name} menu:`, ...lines].join('\n');
}
