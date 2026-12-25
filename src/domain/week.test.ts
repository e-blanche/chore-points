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
  maxPoints,
  setIdFor,
  weekIdOf,
  weeksBetween,
} from './week';
import type { WeekRecord } from './types';

const [setA, setB] = DEFAULT_SETS;

describe('default sets', () => {
  it('match the paper cards: 21 points each', () => {
    expect(maxPoints(setA.tasks)).toBe(21);
    expect(maxPoints(setB.tasks)).toBe(21);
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
  it('gives points only for fully completed tasks', () => {
    const rec = week({
      'a-dishwasher': [true, true, true, true, false, false, false], // 4 days: no points
      'a-mop': one, // 1/2: no points
      'a-trash': [false, false, true, false, false, false, false], // as needed, ticked: 5
      'a-plants': one, // 1
      'a-room': one, // 1
    });
    expect(autoPoints(rec, setA.tasks)).toBe(7);
    expect(allComplete(rec, setA.tasks)).toBe(false);
  });
  it('gives full dishwasher points from 5 days', () => {
    const dw = setA.tasks.find((t) => t.id === 'a-dishwasher')!;
    expect(autoPoints(week({ 'a-dishwasher': [true, false, true, true, false, true, true] }), [dw])).toBe(5);
    expect(autoPoints(week({ 'a-dishwasher': [true, false, true, true, false, false, true] }), [dw])).toBe(0);
  });
  it('gives full laundry points from 5 days too', () => {
    const lb = setB.tasks.find((t) => t.id === 'b-laundry')!;
    expect(autoPoints(week({ 'b-laundry': [true, true, false, true, true, true, false] }), [lb])).toBe(4);
    expect(autoPoints(week({ 'b-laundry': [true, true, false, true, false, true, false] }), [lb])).toBe(0);
  });
  it('counts the own room like any other chore (1 point)', () => {
    const checks: Record<string, boolean[]> = {};
    setA.tasks.filter((t) => t.id !== 'a-room' && !t.bonus).forEach((t) => (checks[t.id] = all));
    expect(autoPoints(week(checks), setA.tasks)).toBe(20);
    expect(allComplete(week(checks), setA.tasks)).toBe(false);
  });
  it('gives the maximum when everything is done', () => {
    const checks: Record<string, boolean[]> = {};
    setA.tasks.filter((t) => !t.bonus).forEach((t) => (checks[t.id] = all));
    expect(autoPoints(week(checks), setA.tasks)).toBe(21);
    expect(allComplete(week(checks), setA.tasks)).toBe(true);
  });
  it('labels frequencies like the cards', () => {
    expect(setA.tasks.map(frequencyLabel)).toEqual([
      '1× a week', 'As needed', '1× a week', 'Every day (5 = full points)', '2× a week', '1× a week', '1× a week', '1× a week',
    ]);
  });
});

describe('extra jobs', () => {
  const one = [true, false, false, false, false, false, false];
  const checks: Record<string, boolean[]> = {};
  setA.tasks.filter((t) => !t.bonus).forEach((t) => (checks[t.id] = Array(7).fill(true)));
  it('are optional: the week is complete without them', () => {
    expect(autoPoints({ checks }, setA.tasks)).toBe(21);
    expect(allComplete({ checks }, setA.tasks)).toBe(true);
  });
  it('add their points on top of the maximum', () => {
    expect(autoPoints({ checks: { ...checks, 'a-recycling': one } }, setA.tasks)).toBe(22);
    expect(maxPoints(setA.tasks)).toBe(21);
  });
  it('do not make up for a missed chore', () => {
    const rec = { checks: { ...checks, 'a-plants': [], 'a-recycling': one } };
    expect(autoPoints(rec, setA.tasks)).toBe(21);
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
      { ...base, id: '1', weekId: '2026-12-07', status: 'approved', approvedPoints: 21, approvedMoney: 42, paid: true },
      { ...base, id: '2', weekId: '2026-11-30', status: 'approved', approvedPoints: 15, approvedMoney: 30 },
      { ...base, id: '3', weekId: '2026-12-14', status: 'submitted' },
    ];
    expect(childTotals(recs, 'c1')).toEqual({ points: 36, money: 72, owed: 30, weeks: 2 });
  });
});

describe('migration', () => {
  it('gives older families the v6 chores, once, and keeps the rest', () => {
    const s = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    const old = {
      ...s,
      schemaVersion: 2,
      moneyPerPoint: 3,
      sets: s.sets.map((x) => ({ ...x, tasks: [{ id: 'old', name: 'Old chore', points: 21, timesPerWeek: 1 }] })),
    };
    const v3 = migrateSettings(old)!;
    expect(v3.schemaVersion).toBe(SCHEMA_VERSION);
    expect(v3.sets.map((x) => x.tasks.length)).toEqual([8, 7]);
    expect(v3.sets.map((x) => maxPoints(x.tasks))).toEqual([21, 21]);
    expect(v3.moneyPerPoint).toBe(3);
    expect(v3.children).toEqual(s.children);
    expect(v3.sets[0].tasks.find((t) => t.id === 'a-dishwasher')?.fullPointsAt).toBe(5);
    expect(migrateSettings(v3)).toBeNull();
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
  it('gives a v5 family the recycling as an extra job in Set A, worth the same as in Set B', () => {
    const v5 = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    v5.schemaVersion = 5;
    v5.sets[0].tasks = v5.sets[0].tasks.filter((t) => t.id !== 'a-recycling');
    v5.sets[1].tasks.find((t) => t.id === 'b-trash')!.points = 3; // a parent's own change
    const v6 = migrateSettings(v5)!;
    expect(v6.sets[0].tasks.slice(0, -1)).toEqual(v5.sets[0].tasks);
    expect(v6.sets[0].tasks.at(-1)).toMatchObject({ id: 'a-recycling', points: 3, bonus: true });
    expect(v6.sets[1]).toEqual(v5.sets[1]);
  });
  it('does not add the recycling twice if the parent already added it to Set A', () => {
    const v5 = defaultSettings({ childNames: ['a', 'b'], parentPinHash: 'x', anchorWeekId: '2026-12-14' });
    v5.schemaVersion = 5;
    v5.sets[0].tasks.at(-1)!.id = 't-own';
    expect(migrateSettings(v5)!.sets[0].tasks).toEqual(v5.sets[0].tasks);
  });
});
