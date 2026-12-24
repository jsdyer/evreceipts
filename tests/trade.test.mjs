import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {change,monthly,registrations,quarter,exportRows} from '../web/trade-model.mjs';
const data=JSON.parse(readFileSync(new URL('../web/quota.json',import.meta.url)));
test('Year 1 utilization reconciles and future months stay unknown',()=>{
  const r=data.reports[0], series=monthly(r,true);
  assert.equal(r.used,19767);
  assert.equal(r.used+r.remaining,r.maximum);
  assert.equal(series[0].series.at(-1)[1],15603);
  assert.equal(series[1].series[3][1],19767);
  assert.equal(series[1].series[4][1],null);
  assert.equal(monthly(r)[0].series[0][1],0);
});
test('revisions compare within quota year only',()=>{
  const r=data.reports[0];
  const all=[r,{...r,used:r.used-5},{...r,start:'2027-03-01',used:1}];
  assert.equal(change(all,0),null);assert.equal(change(all,1),-5);assert.equal(change(all,2),null);
});
test('quarter matching and other origin choices',()=>{
  const t=data.tables[0], series=registrations(t,'Zero-emission','Asia');
  assert.equal(series[0].change,null);assert.equal(quarter('2026-07'),'2026 Q3');
  assert.equal(series.at(-1).n,37149);assert.equal(series.at(-1).total,69164);
  assert.equal(registrations(t,'All fuel types','Europe').at(-1).n,40626);
  assert.equal(exportRows([['=x',null,-1]]),`"'=x","","-1"`);
});
