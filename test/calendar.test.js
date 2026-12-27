import test from 'node:test';
import assert from 'node:assert/strict';
import {adjacentDate,monthCells,shiftMonth,resolveDashboardDate} from '../lib/calendar.js';
test('daily navigation does not jump over missing or future dates',()=>{
  const dates=new Set(['2026-12-24','2026-12-26','2026-12-27','2026-12-28']);
  assert.equal(adjacentDate('2026-12-26',-1,dates,'2026-12-27'),null);
  assert.equal(adjacentDate('2026-12-26',1,dates,'2026-12-27'),'2026-12-27');
  assert.equal(adjacentDate('2026-12-27',1,dates,'2026-12-27'),null);
  assert.equal(adjacentDate('2026-12-25',-1,dates,'2026-12-27'),'2026-12-24');
});
test('calendar handles Monday alignment, leap February and year boundaries',()=>{
  assert.equal(shiftMonth('2026-12',1),'2027-01');
  assert.equal(shiftMonth('2027-01',-1),'2026-12');
  assert.equal(monthCells('2024-02').filter(Boolean).length,29);
  assert.deepEqual(monthCells('2026-12').slice(0,3),[null,'2026-12-01','2026-12-02']);
  assert.equal(monthCells('2026-12').at(-1),'2026-12-31');
});
test('dashboard date validation preserves other periods and rejects invalid dates',()=>{
  const today='2026-12-27';
  assert.equal(resolveDashboardDate('daily',null,today),today);
  assert.equal(resolveDashboardDate('monthly',null,today),today);
  assert.equal(resolveDashboardDate('daily','2026-12-26',today),'2026-12-26');
  for(const d of ['2026-12-28','2026-02-30','', 'invalid'])assert.equal(resolveDashboardDate('daily',d,today),null);
  assert.equal(resolveDashboardDate('monthly','2026-12-26',today),null);
});
