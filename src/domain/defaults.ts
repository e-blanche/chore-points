import type { ChoreSet, Settings, Task } from './types';
import { AS_NEEDED } from './week';

/**
 * Example chore sets for a new family: 20 points each, plus one optional extra job in Set A.
 * They are only a starting point, copied into the family's settings at setup and changed there
 * (Parent → Settings). A family's real chores and points stay in its own data, not in this file.
 */
const ownRoom = (id: string): Task => ({
  id,
  name: 'Tidy up your own room',
  details: 'Make the bed, put clothes away',
  points: 3,
  timesPerWeek: 1,
});

export const DEFAULT_SETS: ChoreSet[] = [
  {
    id: 'A',
    name: 'Set A',
    subtitle: 'Kitchen + plants',
    inRotation: true,
    tasks: [
      { id: 'a-dishwasher', name: 'Unload the dishwasher', points: 4, timesPerWeek: 7, fullPointsAt: 5 },
      { id: 'a-trash', name: 'Take out the trash', points: 2, timesPerWeek: AS_NEEDED },
      { id: 'a-table', name: 'Wipe the table and counters', points: 3, timesPerWeek: 3 },
      { id: 'a-mop', name: 'Mop the kitchen floor', points: 6, timesPerWeek: 2, perTime: true },
      { id: 'a-plants', name: 'Water the plants', points: 2, timesPerWeek: 1 },
      ownRoom('a-room'),
      { id: 'a-car', name: 'Help wash the car', points: 2, timesPerWeek: 1, bonus: true },
    ],
  },
  {
    id: 'B',
    name: 'Set B',
    subtitle: 'Bathroom + laundry',
    inRotation: true,
    tasks: [
      { id: 'b-bathroom', name: 'Clean the bathroom', details: 'Sink, mirror, floor', points: 5, timesPerWeek: 1 },
      { id: 'b-vacuum', name: 'Vacuum the living room', points: 4, timesPerWeek: 1 },
      { id: 'b-laundry', name: 'Put away the laundry', points: 3, timesPerWeek: 7, fullPointsAt: 5 },
      { id: 'b-dust', name: 'Dust the shelves', points: 2, timesPerWeek: 1 },
      { id: 'b-pet', name: 'Feed the cat', points: 3, timesPerWeek: 7 },
      ownRoom('b-room'),
    ],
  },
];

export const CHILD_COLORS = ['#6c5ce7', '#00a8a8', '#e17055', '#d63384', '#2d9c4a', '#e0a100'];

export function defaultSettings(
  opts: { childNames: string[]; parentPinHash: string; anchorWeekId: string },
): Settings {
  const children = opts.childNames.map((name, i) => ({
    id: `c${i + 1}`,
    name,
    color: CHILD_COLORS[i % CHILD_COLORS.length],
  }));
  const rotationSets = DEFAULT_SETS.filter((s) => s.inRotation);
  const anchorAssignment: Record<string, string> = {};
  children.forEach((c, i) => {
    anchorAssignment[c.id] = rotationSets[i % rotationSets.length].id;
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    familyName: 'Our family',
    currency: 'PLN',
    moneyPerPoint: 1,
    submitFromHour: 18,
    parentPinHash: opts.parentPinHash,
    children,
    sets: structuredClone(DEFAULT_SETS),
    rotation: { enabled: false, anchorWeekId: opts.anchorWeekId, anchorAssignment },
    firstWeekId: opts.anchorWeekId,
  };
}

export const SCHEMA_VERSION = 8;

/**
 * Brings settings saved by an older version up to date. Returns null when nothing changed.
 * It never replaces a family's chores or points with the example sets above.
 * v4, v5: two daily chores earn full points from 5 days (if the parent hasn't set it already).
 * v7: weeks before 21 Dec 2026 are left out, because the app wasn't really used yet.
 * v8: one twice-a-week chore earns its points per time.
 */
export function migrateSettings(s: Settings): Settings | null {
  if ((s.schemaVersion ?? 1) >= SCHEMA_VERSION) return null;
  const next = structuredClone(s);
  const from = s.schemaVersion ?? 1;
  const fiveDays = (taskId: string) => {
    for (const set of next.sets) {
      const t = set.tasks.find((x) => x.id === taskId);
      if (t && t.timesPerWeek === 7 && t.fullPointsAt === undefined) t.fullPointsAt = 5;
    }
  };
  if (from < 4) fiveDays('a-dishwasher');
  if (from < 5) fiveDays('b-laundry');
  if (from < 7) next.firstWeekId ??= '2026-12-21';
  if (from < 8) {
    const mop = next.sets.flatMap((x) => x.tasks).find((t) => t.id === 'a-mop');
    if (mop && mop.timesPerWeek > 1) mop.perTime = true;
  }
  next.schemaVersion = SCHEMA_VERSION;
  return next;
}
