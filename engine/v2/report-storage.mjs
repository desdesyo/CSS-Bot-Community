// Canonical date-first storage paths for every in-game report category.
const CATEGORIES = new Set(['30', 'logs', 'bugs', 'points', 'screenshots']);

export function reportDateFolder(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid report timestamp');
  return date.toISOString().slice(0, 10);
}

export function datedReportPath(category, date, relativeName) {
  if (!CATEGORIES.has(category)) throw new Error('Unknown report category: ' + category);
  const day = String(date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(new Date(day+'T00:00:00.000Z').getTime()) || new Date(day+'T00:00:00.000Z').toISOString().slice(0,10)!==day) throw new Error('Invalid report date folder');
  const name = String(relativeName || '').replaceAll('\\', '/');
  const parts = name.split('/');
  if (!name || name.startsWith('/') || parts.some(part => !part || part === '.' || part === '..')) {
    throw new Error('Invalid report filename');
  }
  return 'logs/by-date/' + day + '/' + category + '/' + name;
}
