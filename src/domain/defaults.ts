import type { ChoreSet, Settings } from './types';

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
    schemaVersion: 1,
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
