export const values = (rows, i) =>
  [...new Set(rows.map((r) => r[i]))].sort((a, b) => a.localeCompare(b, 'en'));
export function rank(
  rows,
  region,
  { kind = '', power = '', period = '' } = {},
) {
  const models = new Map(),
    groups = [];
  let total = 0;
  for (const row of rows) {
    const [place, agreement, name, type, month, , refs] = row;
    if (
      (region !== 'Canada' && region !== place) ||
      (kind && kind !== agreement) ||
      (power && power !== type) ||
      (period && period !== month)
    )
      continue;
    models.set(name, (models.get(name) || 0) + refs.length);
    total += refs.length;
    groups.push(row);
  }
  const sorted = [...models].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'),
  );
  return { region, total, sorted, models, groups };
}
export const shareOf = (n, total) => (total ? n / total : null);
export function evidence(groups, model) {
  const items = new Map();
  for (const [, , name, , , amt, refs] of groups)
    if (model === name) {
      if (!items.has(amt)) items.set(amt, []);
      items.get(amt).push(...refs);
    }
  return [...items]
    .sort((a, b) => b[0] - a[0])
    .map(([k, v]) => [k, v.sort((a, b) => a - b)]);
}
