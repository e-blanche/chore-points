import type { ChoreSet, Settings, Task } from './types';
import { AS_NEEDED } from './week';


/**
 * Default chore sets, as on the family's paper cards (tabele-obowiazkow-v6): 7 chores and
 * 21 points per set, plus one optional extra job in Set A. Everything here can be changed in the app (Parent → Settings).
 * Task ids are kept stable between versions so ticks already made stay on the right chore.
 */
const ownRoom = (id: string): Task => ({
  id,
  name: 'Tidy up your own room',
  details: 'Vacuum, put clothes away in the wardrobe, take dishes back, empty the bin',
  points: 1,
  timesPerWeek: 1,
});

export const DEFAULT_SETS: ChoreSet[] = [
  {
    id: 'A',
    name: 'Set A',
    subtitle: 'Ground floor + plants',
    inRotation: true,
    tasks: [
      { id: 'a-living-room', name: 'Vacuum the living room', points: 1, timesPerWeek: 1 },
      {
        id: 'a-trash',
        name: 'Take out the kitchen trash',
        details: 'Mixed, paper, plastic, glass, bio',
        points: 5,
        timesPerWeek: AS_NEEDED,
      },
      {
        id: 'a-bathroom',
        name: 'Clean the ground-floor bathroom',
        details: 'Sink, mirror, floor, toilet, empty the bin',
        points: 4,
        timesPerWeek: 1,
      },
      { id: 'a-dishwasher', name: 'Unload the dishwasher', points: 5, timesPerWeek: 7, fullPointsAt: 5 },
      {
        id: 'a-mop',
        name: 'Vacuum and mop the tiled floor',
        details: 'Hallway and kitchen',
        points: 4,
        timesPerWeek: 2,
      },
      { id: 'a-plants', name: 'Water the plants in the whole house', points: 1, timesPerWeek: 1 },
      ownRoom('a-room'),
      {
        id: 'a-recycling',
        name: 'Take out the recycling from the 1st floor',
        points: 1,
        timesPerWeek: 1,
        bonus: true,
      },
    ],
  },
  {
    id: 'B',
    name: 'Set B',
    subtitle: '1st and 2nd floor',
    inRotation: true,
    tasks: [
      {
        id: 'b-vacuum1',
        name: 'Vacuum the 1st floor',
        details: 'Hallway, bathroom, walk-in closet',
        points: 2,
        timesPerWeek: 1,
      },
      {
        id: 'b-vacuum2',
        name: 'Vacuum the 2nd floor',
        details: "Hallway, bathroom, parents' bedroom",
        points: 3,
        timesPerWeek: 1,
      },
      {
        id: 'b-bathroom1',
        name: 'Clean the 1st-floor bathroom',
        details: 'Floor, mirror, sinks, toilet, bidet, shower, empty the bin',
        points: 6,
        timesPerWeek: 1,
      },
      {
        id: 'b-bathroom2',
        name: 'Clean the 2nd-floor bathroom',
        details: 'Floor, mirror, bathtub, toilet, empty the bin',
        points: 4,
        timesPerWeek: 1,
      },
      {
        id: 'b-laundry',
        name: 'Unpack the laundry bag',
        details: 'Onto the table in the walk-in closet',
        points: 4,
        timesPerWeek: 7,
        fullPointsAt: 5,
      },
      { id: 'b-trash', name: 'Take out the recycling from the 1st floor', points: 1, timesPerWeek: 1 },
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
    moneyPerPoint: 2,
    submitFromHour: 18,
    parentPinHash: opts.parentPinHash,
    children,
    sets: structuredClone(DEFAULT_SETS),
    rotation: { enabled: false, anchorWeekId: opts.anchorWeekId, anchorAssignment },
  };
}

export const SCHEMA_VERSION = 6;

/**
 * Brings settings saved by an older version up to date. Returns null when nothing changed.
 * v3: Set A and Set B get the chores from the v6 paper cards (7 chores, 21 points each).
 * Earlier versions only had the v2 cards, so their task lists are replaced; set names,
 * children, money and everything else stay as they are.
 * v4: the dishwasher earns full points from 5 days (if the parent hasn't set it already).
 * v5: the same for unpacking the laundry.
 * v6: Set A can also take out the 1st-floor recycling, as an extra job worth the same as in Set B.
 */
export function migrateSettings(s: Settings): Settings | null {
  if ((s.schemaVersion ?? 1) >= SCHEMA_VERSION) return null;
  const next = structuredClone(s);
  const from = s.schemaVersion ?? 1;
  if (from < 3) {
    for (const def of DEFAULT_SETS) {
      const set = next.sets.find((x) => x.id === def.id);
      if (set) set.tasks = structuredClone(def.tasks);
    }
  }
  const fiveDays = (taskId: string) => {
    for (const set of next.sets) {
      const t = set.tasks.find((x) => x.id === taskId);
      if (t && t.timesPerWeek === 7 && t.fullPointsAt === undefined) t.fullPointsAt = 5;
    }
  };
  if (from < 4) fiveDays('a-dishwasher');
  if (from < 5) fiveDays('b-laundry');
  if (from < 6) {
    const setA = next.sets.find((x) => x.id === 'A');
    const original = next.sets.flatMap((x) => x.tasks).find((t) => t.id === 'b-trash');
    const extra = DEFAULT_SETS[0].tasks.find((t) => t.id === 'a-recycling')!;
    const job: Task = { ...extra, ...original, id: extra.id, bonus: true };
    const sameName = (t: Task) => t.name.trim().toLowerCase() === job.name.trim().toLowerCase();
    if (setA && !setA.tasks.some((t) => t.id === job.id || sameName(t))) setA.tasks.push(job);
  }
  next.schemaVersion = SCHEMA_VERSION;
  return next;
}
