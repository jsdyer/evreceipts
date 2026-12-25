import { createRace } from './race.mjs';
import { startTrade } from './trade.mjs';
import {
  $,
  count,
  cash,
  el,
  action,
  options,
  params,
  route,
  share,
  start,
} from './ui.mjs';
import { values, rank, shareOf, evidence } from './model.mjs';
const pct = (n, t) =>
  !t
    ? '—'
    : n && n / t < 0.0005
      ? '<0.1%'
      : (100 * shareOf(n, t)).toFixed(1) + '%';
const month = (k) =>
  new Date(k + '-02T12:00:00Z').toLocaleDateString('en-CA', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
start((data, cfg) => {
  const p = params(),
    rows = data.rows,
    months = values(rows, 4),
    regions = ['Canada', ...values(rows, 0)],
    models = values(rows, 2);
  const keys = ['a', 'b', 'kind', 'power', 'period', 'choose'];
  const opts = (id, items) =>
    options(
      $(id),
      items.map((v) => [v, v]),
    );
  for (const k of ['a', 'b']) opts(k, regions);
  opts('choose', models);
  options($('period'), [
    ['', 'All months'],
    ...months.map((k) => [k, month(k)]),
  ]);
  options($('power'), [
    ['', 'All types'],
    ...values(rows, 3).map((k) => [
      k,
      { BEV: 'Battery electric', PHEV: 'Plug-in hybrid', FCEV: 'Fuel cell' }[
        k
      ] || k,
    ]),
  ]);
  const defaults = [...cfg.regions, '', '', '', cfg.model];
  function set(initial) {
    keys.forEach((key, i) => {
      const sel = $(key),
        v = initial ? p.get(key) : null;
      sel.value = [...sel.options].some((o) => o.value === v) ? v : defaults[i];
      if (sel.selectedIndex < 0) sel.selectedIndex = 0;
    });
  }
  set(true);
  let absolute = p.get('unit') === 'count',
    expanded = false;
  $('total').textContent = count(data.count);
  $('csv').href = data.source.url;
  function draw() {
    const [a, b, kind, power, period, model] = keys.map((k) => $(k).value),
      f = { kind, power, period };
    const groups = [a, b].map((x) => rank(rows, x, f));
    const scale = Math.max(1, ...groups.map((g) => g.sorted[0]?.[1] || 0));
    const perc = Math.max(
      0,
      ...groups.map((g) => (g.total ? g.sorted[0][1] / g.total : 0)),
    );
    $('name').textContent = model;
    $('pct').setAttribute('aria-pressed', !absolute);
    $('abs').setAttribute('aria-pressed', absolute);
    $('explain').textContent =
      (absolute
        ? 'Counts use the same scale in both regions.'
        : 'Share of filtered requests in each region. Both charts use the same scale.') +
      ' Select a model to compare it below.';
    $('lists').replaceChildren();
    $('focus').replaceChildren();
    for (const g of groups) {
      const panel = el('div', 'pane'),
        card = el('div', 'detail');
      panel.append(
        el('h3', '', g.region),
        el(
          'p',
          '',
          count(g.total) + ' requests · ' + g.sorted.length + ' models',
        ),
      );
      if (!g.total) panel.append(el('p', '', 'No requests for these filters.'));
      for (const [name, n] of g.sorted.slice(
        0,
        expanded ? undefined : cfg.pageSize,
      )) {
        const b = action(
          '',
          () => {
            $('choose').value = name;
            draw();
            $('model').tabIndex = -1;
            $('model').focus({ preventScroll: true });
            $('model').scrollIntoView();
          },
          'pick',
        );
        b.setAttribute('aria-pressed', name === model);
        const info = el('span', 'row'),
          track = el('span', 'track'),
          bar = el('i');
        info.append(
          el('span', 'title', name),
          el(
            'strong',
            '',
            absolute ? count(n) : pct(n, g.total) + ' · ' + count(n),
          ),
        );
        bar.style.width =
          100 * (absolute ? n / scale : n / g.total / perc) + '%';
        track.append(bar);
        b.append(info, track);
        panel.append(b);
      }
      $('lists').append(panel);
      const n = g.models.get(model) || 0;
      card.append(
        el('h3', '', g.region),
        el(
          'strong',
          '',
          g.total
            ? count(n) + ' of ' + count(g.total) + ' · ' + pct(n, g.total)
            : 'No requests in this selection',
        ),
        el('small', '', period ? month(period) : 'All months'),
      );
      if (n) {
        const proof = el('details');
        proof.append(el('summary', '', 'Eligible amounts & CSV rows'));
        proof.ontoggle = () => {
          if (proof.open && proof.children.length === 1)
            for (const [amt, lines] of evidence(g.groups, model)) {
              const r = el('div'),
                refs = el('small', '', 'CSV records ' + lines.join(', '));
              refs.tabIndex = 0;
              r.append(
                el(
                  'b',
                  '',
                  cash(amt) +
                    ' eligible · ' +
                    count(lines.length) +
                    (lines.length === 1 ? ' request' : ' requests'),
                ),
                refs,
              );
              proof.append(r);
            }
        };
        card.append(proof);
      }
      $('focus').append(card);
    }
    $('more').hidden = groups.every((g) => g.sorted.length <= cfg.pageSize);
    $('more').textContent = expanded
      ? 'Show top ' + cfg.pageSize
      : 'Show all models';
    const trend = months.map((m) => [
      m,
      ...[a, b].map((r) => {
        const g = rank(rows, r, { kind, power, period: m });
        return [g.models.get(model) || 0, g.total];
      }),
    ]);
    const value = ([n, t]) => (t ? (absolute ? n : n / t) : 0);
    const max =
      Math.max(0, ...trend.flatMap((row) => row.slice(1).map(value))) || 1;
    const chart = $('timeline');
    chart.replaceChildren();
    const title = el('div', 'month');
    title.append(...['Month', a, b].map((k) => el('b', '', k)));
    chart.append(title);
    for (const [m, ...pairs] of trend) {
      const row = el('div', 'month' + (m === period ? ' selected' : ''));
      row.append(el('b', '', month(m).split(' ')[0]));
      for (const pair of pairs) {
        const [n, total] = pair,
          v = el('span'),
          bar = el('i');
        bar.style.width = (100 * value(pair)) / max + '%';
        v.append(
          bar,
          el('span', 'sr', count(n) + ' of ' + count(total) + ' requests '),
          !total ? '—' : absolute ? count(n) : pct(n, total),
        );
        row.append(v);
      }
      chart.append(row);
    }
    route({
      a,
      b,
      kind,
      power,
      period,
      choose: model,
      unit: absolute ? 'count' : 'share',
    });
  }
  for (const k of keys)
    $(k).onchange = () => {
      expanded = false;
      draw();
    };
  $('abs').onclick = () => {
    absolute = true;
    draw();
  };
  $('pct').onclick = () => {
    absolute = false;
    draw();
  };
  $('reset').onclick = () => {
    set(false);
    absolute = expanded = false;
    draw();
  };
  $('more').onclick = () => {
    expanded = !expanded;
    draw();
    if (!expanded) $('rank').scrollIntoView();
  };
  $('return').onclick = (e) => {
    e.preventDefault();
    $('rank').scrollIntoView();
    $('pct').focus({ preventScroll: true });
  };
  share($('copy'));

  function view(game) {
    $('race').hidden = !game;
    $('explorer').hidden = game;
    $('race-mode').setAttribute('aria-pressed', game);
    $('compare-mode').setAttribute('aria-pressed', !game);
  }
  function compare() {
    view(false);
    draw();
  }
  function inspect(heat, model) {
    const other = $('a').value === heat.region ? $('b').value : $('a').value;
    $('a').value = heat.region;
    $('b').value = other === heat.region ? (heat.region === 'Canada' ? regions[1] : 'Canada') : other;
    $('kind').value = heat.kind;
    $('power').value = '';
    $('period').value = heat.period;
    $('choose').value = model;
    expanded = false;
    absolute = true;
    compare();
    const proof = $('focus').querySelector('details');
    proof.open = true;
    $('model').tabIndex = -1;
    $('model').focus({ preventScroll: true });
    $('model').scrollIntoView();
  }
  const showRace = createRace(data, cfg, p, regions, months, inspect);
  function game() {
    view(true);
    showRace();
  }
  $('race-mode').onclick = game;
  $('compare-mode').onclick = compare;
  const legacy = [...keys, 'view', 'unit', 'quota', 'controls', 'rank', 'model', 'incentives'].some(key => p.has(key));
  if (legacy) compare();
  else game();
  startTrade(p, compare);
});
