import { rank } from './model.mjs';

// Limit the usual field to three, but never leave out a model tied for first.
export function lineup(rows, region, kind, period = '') {
  const result = rank(rows, region, { kind, period });
  const high = result.sorted[0]?.[1] || 0;
  const leaders = result.sorted.filter(([, n]) => n === high).map(([model]) => model);
  const cars = result.sorted.slice(0, Math.max(3, leaders.length))
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([name, n]) => ({ name, n, distance: n / high, leader: n === high }));
  const playable = cars.length > leaders.length;
  const gap = leaders.length === 1 && playable ? high - result.sorted[1][1] : null;
  return { region, kind, period, total: result.total, cars, high, leaders, gap, playable };
}

export function selection(query, regions, months, config) {
  const defaults = config.race ?? {};
  const valid = (items, ...keys) => keys.find(k => items.includes(k)) ?? items[0];
  return {
    region: valid(regions, query.get('region'), defaults.region, config.regions[0]),
    kind: valid(['Lease', 'Purchase'], query.get('agreement'), defaults.agreement),
    period: valid(['', ...months], query.get('month')),
    revealed: query.get('race') === 'show',
  };
}

export function raceLink({ region, kind, period }, revealed) {
  const state = { race: revealed ? 'show' : 'play', region, agreement: kind };
  if (period) state.month = period;
  return state;
}

// Visiting another region always offers a new playable round when possible.
export function nextRace(rows, regions, current) {
  const at = regions.indexOf(current.region);
  for (const period of new Set([current.period, ''])) {
    for (let i = 1; i < regions.length; i++) {
      const entry = lineup(rows, regions[(at + i) % regions.length], current.kind, period);
      if (entry.playable) return entry;
    }
  }
  return null;
}
