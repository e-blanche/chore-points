import type { ChoreSet, Settings, Task } from './types';

/** Basic duty from the family rules: required every week, but worth no points. */
export const ROOM_TASK_NAME = 'Tidy up and vacuum your own room';
const roomTask = (id: string): Task => ({
  id,
  name: ROOM_TASK_NAME,
  details: 'Your bedroom, properly. Part of the weekend cleaning',
  points: 0,
  timesPerWeek: 1,
});

/**
 * Default chore sets. Everything here can be changed in the app
 * (Parent → Settings), so this is only the starting point.
 */
export const DEFAULT_SETS: ChoreSet[] = [
  {
    id: 'A',
    name: 'Set A',
    subtitle: 'Ground floor + plants',
    inRotation: true,
    tasks: [
      { id: 'a-dishwasher', name: 'Unload the dishwasher', points: 5, timesPerWeek: 7 },
      {
        id: 'a-vacuum',
        name: 'Vacuum the ground floor',
        details: 'Room, hallway, bathroom, kitchen',
        points: 4,
        timesPerWeek: 1,
      },
      {
        id: 'a-bathroom',
        name: 'Clean the ground-floor bathroom',
        details: 'Sink, mirror, floor, toilet',
        points: 4,
        timesPerWeek: 1,
      },
      {
        id: 'a-trash',
        name: 'Take out the kitchen trash',
        details: 'Mixed waste and recycling',
        points: 5,
        timesPerWeek: 2,
      },
      {
        id: 'a-mop',
        name: 'Mop the tiled floor',
        details: 'Hallway and kitchen',
        points: 2,
        timesPerWeek: 1,
      },
      { id: 'a-plants', name: 'Water the plants in the whole house', points: 1, timesPerWeek: 1 },
      roomTask('a-room'),
    ],
  },
  {
    id: 'B',
    name: 'Set B',
    subtitle: '1st and 2nd floor',
    inRotation: true,
    tasks: [
      {
        id: 'b-laundry',
        name: 'Unpack the laundry bag',
        details: 'Onto the table in the walk-in closet',
        points: 4,
        timesPerWeek: 7,
      },
      {
        id: 'b-bathroom1',
        name: 'Clean the 1st-floor bathroom',
        details: 'Floor, mirror, sinks, toilet, bidet, shower, bin',
        points: 7,
        timesPerWeek: 1,
      },
      {
        id: 'b-bathroom2',
        name: 'Clean the 2nd-floor bathroom',
        details: 'Floor, mirror, bathtub, toilet',
        points: 4,
        timesPerWeek: 1,
      },
      {
        id: 'b-vacuum1',
        name: 'Vacuum the 1st floor',
        details: 'Hallway, bathroom, walk-in closet',
        points: 3,
        timesPerWeek: 1,
      },
      {
        id: 'b-vacuum2',
        name: 'Vacuum the 2nd floor',
        details: "Hallway, bathroom, parents' bedroom",
        points: 3,
        timesPerWeek: 1,
      },
      roomTask('b-room'),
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

export const SCHEMA_VERSION = 2;

/**
 * Brings settings saved by an older version up to date. Returns null when nothing changed.
 * v2: adds the "own room" basic duty to Set A and Set B (if they still exist and don't have it).
 */
export function migrateSettings(s: Settings): Settings | null {
  if ((s.schemaVersion ?? 1) >= SCHEMA_VERSION) return null;
  const next = structuredClone(s);
  for (const [setId, taskId] of [['A', 'a-room'], ['B', 'b-room']] as const) {
    const set = next.sets.find((x) => x.id === setId);
    if (set && !set.tasks.some((t) => t.id === taskId)) set.tasks.push(roomTask(taskId));
  }
  next.schemaVersion = SCHEMA_VERSION;
  return next;
}
