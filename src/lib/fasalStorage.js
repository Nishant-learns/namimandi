import { createDemoFields } from './fasalData.js';

const FIELDS_KEY = 'fasalloop_fields_v1';
const ACTIVE_FIELD_KEY = 'fasalloop_active_field_v1';

export function loadFields() {
  try {
    const raw = localStorage.getItem(FIELDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to demo
  }
  const demo = createDemoFields();
  saveFields(demo);
  return demo;
}

export function saveFields(fields) {
  try {
    localStorage.setItem(FIELDS_KEY, JSON.stringify(fields));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveFieldId(fields) {
  try {
    const saved = localStorage.getItem(ACTIVE_FIELD_KEY);
    if (saved && fields.some((f) => f.id === saved)) return saved;
  } catch {
    // ignore
  }
  return fields[0]?.id || '';
}

export function saveActiveFieldId(fieldId) {
  try {
    localStorage.setItem(ACTIVE_FIELD_KEY, fieldId);
  } catch {
    // ignore
  }
}

export function resetToDemoFields() {
  const demo = createDemoFields();
  saveFields(demo);
  saveActiveFieldId(demo[0].id);
  return demo;
}

export function computeSeasonExpenses(field) {
  if (!field) return { totalINR: 0, byCategory: {}, items: [] };
  const items = [];

  for (const evt of field.events || []) {
    const cost = Number(evt.costINR) || 0;
    if (cost > 0) {
      items.push({
        id: evt.id,
        date: evt.date,
        title: evt.title,
        category: evt.expenseCategory || 'Other',
        costINR: cost,
        source: 'Timeline',
      });
    }
  }

  const byCategory = {};
  let totalINR = 0;
  for (const item of items) {
    totalINR += item.costINR;
    byCategory[item.category] = (byCategory[item.category] || 0) + item.costINR;
  }

  return { totalINR, byCategory, items };
}
