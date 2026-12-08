import { badRequest } from './httpError.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Мінімалістичний валідатор: schema = { field: [rule, ...] }.
 * Повертає очищений об'єкт лише з описаними полями або кидає 400 зі списком помилок.
 */
export function validate(body, schema, { partial = false } = {}) {
  const errors = {};
  const out = {};
  for (const [field, rules] of Object.entries(schema)) {
    let value = body?.[field];
    if (typeof value === 'string') value = value.trim();
    const empty = value === undefined || value === null || value === '';
    if (empty) {
      if (rules.includes('required') && !partial) errors[field] = 'Поле обов\'язкове';
      else if (value === null || value === '') out[field] = null;
      continue;
    }
    for (const rule of rules) {
      const [name, arg] = Array.isArray(rule) ? rule : [rule];
      if (name === 'string' && typeof value !== 'string') errors[field] = 'Має бути рядком';
      if (name === 'email' && !EMAIL_RE.test(value)) errors[field] = 'Некоректний email';
      if (name === 'min' && String(value).length < arg) errors[field] = `Мінімум ${arg} символів`;
      if (name === 'max' && String(value).length > arg) errors[field] = `Максимум ${arg} символів`;
      if (name === 'int') {
        value = Number(value);
        if (!Number.isInteger(value)) errors[field] = 'Має бути цілим числом';
      }
      if (name === 'oneOf' && !arg.includes(value)) errors[field] = `Допустимі значення: ${arg.join(', ')}`;
      if (name === 'date') {
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) errors[field] = 'Некоректна дата';
        else value = d;
      }
    }
    out[field] = value;
  }
  if (Object.keys(errors).length) throw badRequest('Помилка валідації', errors);
  if (partial) for (const k of Object.keys(out)) if (body?.[k] === undefined) delete out[k];
  return out;
}

export function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw badRequest('Некоректний ідентифікатор');
  return id;
}
