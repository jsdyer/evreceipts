import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lineup, selection, raceLink, nextRace } from '../web/race-model.mjs';
import { values } from '../web/model.mjs';

const read = file => JSON.parse(readFileSync(new URL('../web/'+file+'.json', import.meta.url)));
const cfg = read('presets'), { rows } = read('records');
const regions = ['Canada', ...values(rows,0)], months = values(rows,4);
const bc = 'British Columbia';

test('Lease and purchase races have separate leaders and denominators', () => {
  const lease = lineup(rows,bc,'Lease');
  assert.deepEqual(lease.leaders,['Toyota bZ']);
  assert.deepEqual(lease.cars.map(car=>car.n), [470,442,568]);
  assert.equal(lease.high,568);
  assert.equal(lease.total,4100);
  assert.equal(lease.gap,98);
  const purchase = lineup(rows,bc,'Purchase');
  assert.equal(purchase.high,2637);
  assert.equal(purchase.total,14923);
  assert.deepEqual(purchase.leaders,['Tesla Model Y']);
  const next = nextRace(rows,cfg.race.stops,lease);
  assert.equal(next.region,'Ontario');
  assert.equal(next.high,1124);
  assert.equal(lineup(rows,next.region,'Purchase').high,4185);
});

test('No fabricated winner for empty, one-model or tied fields', () => {
  const bcJuly = lineup(rows,bc,'Lease','2026-07');
  assert.deepEqual(bcJuly.leaders,['Ford Mach-E','Toyota bZ']);
  assert.equal(bcJuly.gap,null);
  assert.equal(bcJuly.playable,true);
  assert.equal(bcJuly.high,25);
  assert.equal(bcJuly.total,230);
  const empty = lineup(rows,'Yukon','Lease','2026-03');
  assert.deepEqual(empty.leaders,[]);
  assert.equal(empty.playable,false);
  assert.equal(lineup(rows,'Yukon','Lease','2026-11').playable,false);
  const tied = lineup(rows,'Prince Edward Island','Lease','2026-11');
  assert.equal(tied.cars.length,6);
  assert.equal(tied.leaders.length,6);
  assert.equal(tied.playable,false);
});

test('Lane positions, indexed rows and monthly totals reconcile for every selection', () => {
  for (const region of regions) for (const kind of ['Purchase','Lease']) {
    let total = 0;
    for (const period of months) {
      const result = lineup(rows,region,kind,period);
      const counts = new Map();
      for (const [r,k,name,,m,,refs] of rows)
        if (k===kind && period===m && (region==='Canada'||r===region))
          counts.set(name,(counts.get(name)||0)+refs.length);
      assert.equal(result.total,[...counts.values()].reduce((a,b)=>a+b,0));
      total+=result.total;
      for (const car of result.cars) {
        assert.equal(car.distance,counts.get(car.name)/result.high);
        assert.equal(car.leader,car.n===result.high);
      }
      for (const [name,n] of counts) if(n===result.high) assert.ok(result.leaders.includes(name));
    }
    assert.equal(total,lineup(rows,region,kind).total);
  }
});

test('New recipient regions, months, model names, share links and invalid inputs', () => {
  const extra = [...rows,['New place','Lease','Unseen','BEV','2027-08',1,[1,2]],
    ['New place','Lease','Sample','BEV','2027-08',1,[3]]];
  const custom = lineup(extra,'New place','Lease','2027-08');
  const r = values(extra,0), m = values(extra,4);
  const params = new URLSearchParams(raceLink(custom,true));
  const expected = {region:'New place',kind:'Lease',period:'2027-08',revealed:true};
  assert.deepEqual(selection(params,r,m,cfg),expected);
  assert.deepEqual(selection(new URLSearchParams('region=gone&agreement=pick&month=no&race=unknown'),r,m,cfg),
    {region:bc,kind:'Lease',period:'',revealed:false});
  assert.equal(nextRace(extra,[bc,'New place'],lineup(rows,bc,'Lease','2027-08')).high,2);
  assert.equal(nextRace(rows,['Yukon'],lineup(rows,'Yukon','Lease')),null);
});
