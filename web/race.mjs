import { $, el, count, action, options, route, share } from './ui.mjs';
import { lineup, raceLink, selection, nextRace } from './race-model.mjs';

const monthName = date => new Date(date + '-02T12:00:00Z')
  .toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dateLabel = date => new Date(date + 'T12:00:00Z')
  .toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const requests = n => count(n) + (n === 1 ? ' request' : ' requests');
const opposite = kind => kind === 'Lease' ? 'Purchase' : 'Lease';

function vehicle(index) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 136 56');
  svg.setAttribute('aria-hidden', 'true');
  const icon = document.createElementNS(ns, 'use');
  icon.setAttribute('href', '#ev-' + ['hatch', 'coupe', 'suv'][index % 3]);
  svg.append(icon);
  return svg;
}

export function createRace(data, cfg, query, regions, months, inspect) {
  const { rows, source } = data;
  const region = $('race-region'), period = $('race-period'), lanes = $('lanes');
  const initial = selection(query, regions, months, cfg);
  const span = dateLabel(source.start) + ' – ' + dateLabel(source.end) + ', ' + source.end.slice(0,4);
  const stops = [...new Set([...(cfg.race?.stops ?? []).filter(r=>regions.includes(r)), ...regions])];
  options(region, regions.map(r => [r, r]));
  options(period, [['', 'All months'], ...months.map(k => [k, monthName(k)])]);
  $('race-source').href = source.url;
  share($('race-copy'));

  let heat = lineup(rows, initial.region, initial.kind, initial.period);
  let revealed = initial.revealed || !heat.playable;
  let pick;

  function summary() {
    const { kind, playable, leaders, high, gap, total } = heat;
    const other = lineup(rows, heat.region, opposite(kind), heat.period);
    let title, heading, fact;
    const clue = other.leaders.length === 1 ?
      other.leaders[0] + ' led ' + other.kind.toLowerCase() + ' requests with ' + count(other.high) + '.' :
      other.leaders.length ? other.leaders.length + ' models tied for first on ' + other.kind.toLowerCase() + ' requests.' :
        'There were no ' + other.kind.toLowerCase() + ' requests in this selection.';
    if (!revealed) {
      heading = 'Pick a car to race';
      title = kind === 'Lease' ? 'The lease race' : 'The purchase race';
      fact = clue + ' Which model led the ' + count(total) + ' ' + kind.toLowerCase() + ' requests?';
    } else if (!total) {
      heading = 'No race';
      title = 'No requests here';
      fact = 'Try another month or switch agreements. ' + clue;
    } else {
      heading = pick ? (leaders.includes(pick) ? 'You got it!' : 'You picked ' + pick) :
        playable ? 'Race result' : 'No guess needed';
      if (leaders.length === 1) {
        title = leaders[0];
        fact = count(high) + ' of ' + count(total) + ' ' + kind.toLowerCase() + (total === 1 ? ' request (' : ' requests (') +
          (high / total * 100).toFixed(1) + '%). ' +
          (gap == null ? 'Only one model appeared.' : 'It led by ' + requests(gap) + '.');
      } else {
        title = leaders.length + ' models tied';
        fact = leaders.join(', ') + ' shared first place with ' + requests(high) + ' each out of ' + count(total) + '.';
      }
    }
    $('finish').replaceChildren(el('p', 'flag', heading), el('h2', '', title), el('p', '', fact));
    if (total && revealed) $('finish').append(el('p', 'other', clue));
  }
  function run() {
    lanes.classList.remove('driving');
    // Restart the short animation for the same cars, including repeated replays.
    void lanes.offsetWidth;
    lanes.classList.add('driving');
  }
  function paint(animate = false) {
    const { kind, cars, total, playable } = heat;
    region.value = heat.region;
    period.value = heat.period;
    let range = heat.period ? monthName(heat.period) : span;
    if (heat.period === source.start.slice(0, 7) && !source.start.endsWith('-01'))
      range += ' · from day ' + Number(source.start.slice(-2));
    $('scope').textContent = heat.region + ' · ' + range;
    $('purchases').setAttribute('aria-pressed', kind === 'Purchase');
    $('leases').setAttribute('aria-pressed', kind === 'Lease');
    summary();
    lanes.classList.remove('driving');
    lanes.replaceChildren(...cars.map((car, i) => {
      const lane = action('', () => {
        if (revealed) {
          inspect(heat, car.name);
          return;
        }
        revealed = true;
        pick = car.name;
        paint(true);
        $('inspect-race').focus({ preventScroll: true });
        $('finish').scrollIntoView({ block: 'nearest' });
      }, 'lane');
      const sign = el('span', 'sign');
      const leading = revealed && car.leader;
      const result = revealed ? count(car.n) : 'Pick →';
      sign.append(el('span', '', car.name), el('b', '', result));
      const road = el('span', 'road'), motion = el('span', 'motion');
      motion.append(vehicle(i));
      road.append(motion);
      lane.append(sign, road);
      if (leading) lane.classList.add('first');
      lane.style.setProperty('--run', (revealed ? car.distance * 100 : 0) + '%');
      lane.setAttribute('aria-label', revealed ? car.name + ' · ' + requests(car.n) +
        (leading ? ' · first place' : '') + ' · check rows' : 'Pick ' + car.name);
      return lane;
    }));
    if (!total) lanes.append(el('p', 'empty', 'No cars to line up for this selection.'));
    if (revealed && animate) run();
    $('scale').textContent = revealed && total ?
      'Distance shows requests relative to the leader. Tap a car to check its rows.' :
      total ? 'Tap a car to make your guess. Ties count.' : '';
    $('inspect-race').hidden = !revealed || !total;
    $('inspect-race').textContent = heat.leaders.length > 1 ? 'Check the tie' : 'Check rows';
    $('retry-race').hidden = !revealed || !playable;
    $('replay-race').textContent = revealed ? 'Replay race' : 'Show result';
    $('race').classList.toggle('has-result', revealed);
    $('replay-race').hidden = !total;
    $('next-race').disabled = nextRace(rows, stops, heat) === null;
    route(raceLink(heat, revealed));
  }
  function change(kind) {
    heat = lineup(rows, region.value, kind, period.value);
    pick = undefined;
    revealed = revealed || !heat.playable;
    paint(true);
  }
  region.onchange = period.onchange = () => change(heat.kind);
  $('purchases').onclick = () => change('Purchase');
  $('leases').onclick = () => change('Lease');
  $('inspect-race').onclick = () => inspect(heat, heat.leaders[0]);
  function play(round) {
    if (!round) return;
    heat = round;
    revealed = false;
    pick = undefined;
    paint();
    lanes.querySelector('button').focus({ preventScroll: true });
    $('race').scrollIntoView({ block: 'start' });
  }
  $('next-race').onclick = () => play(nextRace(rows, stops, heat));
  $('retry-race').onclick = () => play(heat);
  $('replay-race').onclick = () => {
    if (revealed) run();
    else {
      revealed = true;
      paint(true);
      $('inspect-race').focus({ preventScroll: true });
      $('finish').scrollIntoView({ block: 'nearest' });
    }
  };
  return paint;
}
