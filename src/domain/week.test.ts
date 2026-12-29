import { describe, expect, it } from 'vitest';
import { defaultSettings, DEFAULT_SETS, migrateSettings, SCHEMA_VERSION } from './defaults';
import {
  addWeeks,
  allComplete,
  autoPoints,
  canSubmit,
  canTickDay,
  frequencyLabel,
  childTotals,
  countedWeeks,
  extraPoints,
  maxPoints,
  setIdFor,
  weekIdOf,
  weekMaxPoints,
  weeksBetween,
} from './week';
import type { WeekRecord } from './types';

const [setA, setB] = DEFAULT_SETS;

describe('default sets', () => {
  it('are worth 20 points each', () => {
    expect(maxPoints(setA.tasks)).toBe(20);
    expect(maxPoints(setB.tasks)).toBe(20);
  });
});

describe('weeks', () => {
  it('uses Monday as the week id', () => {
    expect(weekIdOf(new Date(2026, 11, 17))).toBe('2026-12-14'); // Thursday
    expect(weekIdOf(new Date(2026, 11, 14))).toBe('2026-12-14'); // Monday
    expect(weekIdOf(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-14'); // Sunday night
    expect(weekIdOf(new Date(2026, 11, 21))).toBe('2026-12-21');
  });
  it('counts weeks across a year boundary and DST', () => {
    expect(weeksBetween('2026-12-28', addWeeks('2026-12-28', 1))).toBe(1);
    expect(weeksBetween('2026-03-23', '2026-03-30')).toBe(1);
    expect(weeksBetween('2026-12-14', '2026-11-30')).toBe(-2);
  });
});

describe('sets', () => {
  const fixed = defaultSettings({ childNames: ['Kid 1', 'Kid 2'], parentPinHash: '', anchorWeekId: '2026-12-14' });
  it('are permanent by default', () => {
    for (const w of ['2026-12-14', '2026-12-21', '2026-12-28', '2027-03-01']) {
      expect(setIdFor(fixed, 'c1', w)).toBe('A');
      expect(setIdFor(fixed, 'c2', w)).toBe('B');
    }
  });
  const s = { ...fixed, rotation: { ...fixed.rotation, enabled: true } };
  it('swap A and B every week when swapping is turned on', () => {
    expect(setIdFor(s, 'c1', '2026-12-14')).toBe('A');
    expect(setIdFor(s, 'c2', '2026-12-14')).toBe('B');
    expect(setIdFor(s, 'c1', '2026-12-21')).toBe('B');
    expect(setIdFor(s, 'c2', '2026-12-21')).toBe('A');
    expect(setIdFor(s, 'c1', '2026-12-07')).toBe('B');
  });
  it('does not rotate a child with a set outside the rotation', () => {
    const withSolo = {
      ...s,
      sets: [...s.sets, { id: 'C', name: 'Set C', inRotation: false, tasks: [] }],
      rotation: { ...s.rotation, anchorAssignment: { ...s.rotation.anchorAssignment, c3: 'C' } },
    };
    expect(setIdFor(withSolo, 'c3', '2026-12-21')).toBe('C');
  });
});

describe('scoring', () => {
  const week = (checks: Record<string, boolean[]>) => ({ checks });
  const all = [true, true, true, true, true, true, true];
  const one = [true, false, false, false, false, false, false];
  it('gives points for fully completed tasks and for each time of per-time tasks', () => {
    const rec = week({
      'a-dishwasher': [true, true, true, true, false, false, false], // 4 days: no points
      'a-mop': one, // 1/2, counted each time: 3 of 6
      'a-trash': [false, false, true, false, false, false, false], // as needed, ticked: 2
      'a-plants': one, // 2
      'a-room': one, // 3
    });
    expect(autoPoints(rec, setA.tasks)).toBe(10);
    expect(allComplete(rec, setA.tasks)).toBe(false);
  });
  it('gives 3 points for mopping once and 6 for twice, never more', () => {
    const mop = setA.tasks.find((t) => t.id === 'a-mop')!;
    const ticks = (n: number) => week({ 'a-mop': all.map((_, i) => i < n) });
    expect([0, 1, 2, 3].map((n) => autoPoints(ticks(n), [mop]))).toEqual([0, 3, 6, 6]);
    expect(allComplete(ticks(1), [mop])).toBe(false);
    expect(autoPoints(ticks(1), [{ ...mop, points: 5 }])).toBe(2); // whole points only
  });
  it('gives full dishwasher points from 5 days', () => {
    const dw = setA.tasks.find((t) => t.id === 'a-dishwasher')!;
    expect(autoPoints(week({ 'a-dishwasher': [true, false, true, true, false, true, true] }), [dw])).toBe(4);
    expect(autoPoints(week({ 'a-dishwasher': [true, false, true, true, false, false, true] }), [dw])).toBe(0);
  });
  it('gives full laundry points from 5 days too', () => {
    const lb = setB.tasks.find((t) => t.id === 'b-laundry')!;
    expect(autoPoints(week({ 'b-laundry': [true, true, false, true, true, true, false] }), [lb])).toBe(3);
    expect(autoPoints(week({ 'b-laundry': [true, true, false, true, false, true, false] }), [lb])).toBe(0);
  });
  it('counts the own room like any other chore (3 points)', () => {
    const checks: Record<string, boolean[]> = {};
    setA.tasks.filter((t) => t.id !== 'a-room' && !t.bonus).forEach((t) => (checks[t.id] = all));
    expect(autoPoints(week(checks), setA.tasks)).toBe(17);
    expect(allComplete(week(checks), setA.tasks)).toBe(false);
  });
  it('gives the maximum when everything is done', () => {
    const checks: Record<string, boolean[]> = {};
    setA.tasks.filter((t) => !t.bonus).forEach((t) => (checks[t.id] = all));
    expect(autoPoints(week(checks), setA.tasks)).toBe(20);
    expect(allComplete(week(checks), setA.tasks)).toBe(true);
  });
  it('labels frequencies', () => {
    expect(setA.tasks.map(frequencyLabel)).toEqual([
      'Every day (5 = full points)', 'As needed', '3× a week', '2× a week', '1× a week', '1× a week', '1× a week',
    ]);
  });
});

describe('extra jobs', () => {
  const one = [true, false, false, false, false, false, false];
  const checks: Record<string, boolean[]> = {};
  setA.tasks.filter((t) => !t.bonus).forEach((t) => (checks[t.id] = Array(7).fill(true)));
  it('are optional: the week is complete without them', () => {
    expect(autoPoints({ checks }, setA.tasks)).toBe(20);
    expect(allComplete({ checks }, setA.tasks)).toBe(true);
  });
  it('add their points on top of the maximum', () => {
    expect(autoPoints({ checks: { ...checks, 'a-car': one } }, setA.tasks)).toBe(22);
    expect(maxPoints(setA.tasks)).toBe(20);
  });
  it('raise what the week is out of only when done', () => {
    const done = { checks: { ...checks, 'a-car': one } };
    expect([weekMaxPoints(undefined, setA.tasks), extraPoints(undefined, setA.tasks)]).toEqual([20, 0]);
    expect([weekMaxPoints({ checks }, setA.tasks), extraPoints({ checks }, setA.tasks)]).toEqual([20, 0]);
    expect([weekMaxPoints(done, setA.tasks), extraPoints(done, setA.tasks)]).toEqual([22, 2]);
  });
  it('follow the parent once the week is approved', () => {
    const done = { checks: { ...checks, 'a-car': one }, status: 'approved' as const };
    const no = { ...done, approvedTaskPoints: { 'a-car': 0 } };
    const yes = { checks, status: 'approved' as const, approvedTaskPoints: { 'a-car': 2 } };
    expect([weekMaxPoints(no, setA.tasks), extraPoints(no, setA.tasks)]).toEqual([20, 0]);
    expect([weekMaxPoints(yes, setA.tasks), extraPoints(yes, setA.tasks)]).toEqual([22, 2]);
  });
  it('do not make up for a missed chore', () => {
    const rec = { checks: { ...checks, 'a-plants': [], 'a-car': one } };
    expect(autoPoints(rec, setA.tasks)).toBe(20);
    expect(allComplete(rec, setA.tasks)).toBe(false);
  });
});

describe('send to parent', () => {
  it('opens on Sunday from the set hour', () => {
    expect(canSubmit('2026-12-14', new Date(2026, 11, 20, 17, 59), 18)).toBe(false);
    expect(canSubmit('2026-12-14', new Date(2026, 11, 20, 18, 0), 18)).toBe(true);
    expect(canSubmit('2026-12-14', new Date(2026, 11, 19, 21, 0), 18)).toBe(false);
  });
  it('stays open for a past week that was not sent', () => {
    expect(canSubmit('2026-12-07', new Date(2026, 11, 15, 9), 18)).toBe(true);
  });
  it('does not allow ticking future days', () => {
    const thu = new Date(2026, 11, 17, 10);
    expect(canTickDay('2026-12-14', 3, thu)).toBe(true);
    expect(canTickDay('2026-12-14', 4, thu)).toBe(false);
  });
});

describe('totals', () => {
  it('sums approved weeks and what is still owed', () => {
    const base = { setId: 'A', checks: {}, childId: 'c1' };
    const recs: WeekRecord[] = [
      { ...base, id: '1', weekId: '2026-12-07', status: 'approved', approvedPoints: 20, approvedMoney: 20, paid: true },
      { ...base, id: '2', weekId: '2026-11-30', status: 'approved', approvedPoints: 15, approvedMoney: 15 },
      { ...base, id: '3', weekId: '2026-12-14', status: 'submitted' },
    ];
    expect(childTotals(recs, 'c1')).toEqual({ points: 35, money: 35, owed: 15, weeks: 2 });
  });
});

describe('migration', () => {
  it.each([1, 2, 5, 6, 7, 8])('keeps the chores, points and money of a v%i family', (version) => {
    const s = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    s.schemaVersion = version;
    s.moneyPerPoint = 7;
    s.sets[0].tasks = [{ id: 'own-1', name: 'Own chore', details: 'As the family wrote it', points: 11, timesPerWeek: 1 }];
    s.sets[1].tasks = [{ id: 'own-2', name: 'Another one', points: 9, timesPerWeek: 7 }];
    const next = migrateSettings(s) ?? s;
    expect(next).toEqual({ ...s, schemaVersion: SCHEMA_VERSION });
    expect(migrateSettings(next)).toBeNull();
  });
  it('adds the 5-day rule to a v3 family without touching other chores', () => {
    const s = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    const v3 = structuredClone(s);
    v3.schemaVersion = 3;
    delete v3.sets[0].tasks.find((t) => t.id === 'a-dishwasher')!.fullPointsAt;
    delete v3.sets[1].tasks.find((t) => t.id === 'b-laundry')!.fullPointsAt;
    v3.sets[0].tasks[0].points = 9; // a parent's own change
    const v4 = migrateSettings(v3)!;
    expect(v4.sets[0].tasks.find((t) => t.id === 'a-dishwasher')?.fullPointsAt).toBe(5);
    expect(v4.sets[0].tasks[0].points).toBe(9);
    expect(v4.sets[1].tasks.find((t) => t.id === 'b-laundry')?.fullPointsAt).toBe(5);
  });
  it('makes mopping count each time for a v6 family, keeping its own points', () => {
    const v6 = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    v6.schemaVersion = 6;
    const mop = v6.sets[0].tasks.find((t) => t.id === 'a-mop')!;
    delete mop.perTime;
    mop.points = 6; // a parent's own change
    const v8 = migrateSettings(v6)!;
    expect(v8.sets[0].tasks.find((t) => t.id === 'a-mop')).toEqual({ ...mop, perTime: true });
    expect(v8.sets[1]).toEqual(v6.sets[1]);
  });
  it('makes mopping count each time for a v7 family too', () => {
    const v7 = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    v7.schemaVersion = 7;
    delete v7.sets[0].tasks.find((t) => t.id === 'a-mop')!.perTime;
    const v8 = migrateSettings(v7)!;
    expect(v8.sets[0].tasks.find((t) => t.id === 'a-mop')?.perTime).toBe(true);
    expect(v8.firstWeekId).toBe(v7.firstWeekId);
  });
  it('leaves out the weeks before 21 Dec 2026 for a v6 family', () => {
    const s = defaultSettings({ childNames: ['Ann', 'Ben'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    s.schemaVersion = 6;
    delete s.firstWeekId;
    const next = migrateSettings(s)!;
    const week = (weekId: string) =>
      ({ id: `${weekId}_c1`, weekId, childId: 'c1', setId: 'A', checks: {}, status: 'approved', approvedPoints: 5, approvedMoney: 5 }) as WeekRecord;
    const left = countedWeeks([week('2026-12-14'), week('2026-12-21'), week('2026-12-28')], next);
    expect(left.map((w) => w.weekId)).toEqual(['2026-12-21', '2026-12-28']);
    expect(childTotals(left, 'c1').owed).toBe(10);
  });
});
