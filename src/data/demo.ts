import { defaultSettings } from '../domain/defaults';
import type { ChoreSet, Settings, Task, WeekRecord } from '../domain/types';
import {
  addWeeks,
  autoPoints,
  autoTaskPoints,
  dayIndex,
  fromDateId,
  recordId,
  required,
  roundMoney,
  weekIdOf,
} from '../domain/week';

/**
 * Made-up family for the public demo (the app's address with `?demo`). The weeks are counted
 * back from today, so there is always something to tick, to send and to approve.
 */
export const DEMO_PIN = '1234';
/** hashPin(DEMO_PIN), written out because hashing is async and the store is not. */
export const DEMO_PIN_HASH = '6839f0a90b5e24c76ad8c7e6b96b8f2e559131ab3c6b49cd9060ce6a470b1e40';

export function demoData(now: Date): { settings: Settings; weeks: Record<string, WeekRecord> } {
  const thisWeek = weekIdOf(now);
  const settings: Settings = {
    ...defaultSettings({
      childNames: ['Leo', 'Maya'],
      parentPinHash: DEMO_PIN_HASH,
      anchorWeekId: addWeeks(thisWeek, -4),
    }),
    familyName: 'Demo family',
  };
  const [leo, maya] = settings.children;
  const [setA, setB] = settings.sets;
  const weeks: Record<string, WeekRecord> = {};

  const add = (weeksAgo: number, childId: string, set: ChoreSet, checks: WeekRecord['checks'], more: Partial<WeekRecord> = {}) => {
    const weekId = addWeeks(thisWeek, -weeksAgo);
    const id = recordId(weekId, childId);
    weeks[id] = { id, weekId, childId, setId: set.id, checks, status: 'open', ...more };
  };
  /** Sunday evening of that week, plus some hours. */
  const sunday = (weeksAgo: number, hours: number) => {
    const d = fromDateId(addWeeks(thisWeek, -weeksAgo));
    d.setDate(d.getDate() + 6);
    d.setHours(hours);
    return d.getTime();
  };
  const sent = (weeksAgo: number, set: ChoreSet, checks: WeekRecord['checks']): Partial<WeekRecord> => ({
    status: 'submitted',
    submittedAt: sunday(weeksAgo, 18),
    tasksSnapshot: set.tasks,
    autoPoints: autoPoints({ checks }, set.tasks),
  });
  const approved = (weeksAgo: number, set: ChoreSet, checks: WeekRecord['checks'], paid: boolean, parentNote = ''): Partial<WeekRecord> => {
    const points = autoPoints({ checks }, set.tasks);
    return {
      ...sent(weeksAgo, set, checks),
      status: 'approved',
      approvedTaskPoints: Object.fromEntries(set.tasks.map((t) => [t.id, autoTaskPoints({ checks }, t)])),
      approvedPoints: points,
      approvedMoney: roundMoney(points * settings.moneyPerPoint),
      approvedAt: sunday(weeksAgo, 20),
      parentNote,
      ...(paid && { paid: true, paidAt: sunday(weeksAgo, 20) }),
    };
  };

  const aFull = ticks(setA.tasks);
  const aNoExtra = ticks(setA.tasks, { 'a-car': 0 });
  const aOneMop = ticks(setA.tasks, { 'a-mop': 1, 'a-car': 0 });
  const bFull = ticks(setB.tasks);
  const bNoDust = ticks(setB.tasks, { 'b-dust': 0 });
  const bFewLaundry = ticks(setB.tasks, { 'b-laundry': 3 });

  add(4, leo.id, setA, aNoExtra, approved(4, setA, aNoExtra, true));
  add(4, maya.id, setB, bNoDust, approved(4, setB, bNoDust, true));
  add(3, leo.id, setA, aOneMop, approved(3, setA, aOneMop, true, 'The floor needed a second go this week.'));
  add(3, maya.id, setB, bFull, approved(3, setB, bFull, true));
  add(2, leo.id, setA, aFull, approved(2, setA, aFull, false, 'Great week, thank you!'));
  add(2, maya.id, setB, bFull, approved(2, setB, bFull, false));
  // Last week: Leo still has to send his, Maya's waits for the parent's decision.
  add(1, leo.id, setA, aFull);
  add(1, maya.id, setB, bFewLaundry, sent(1, setB, bFewLaundry));

  // This week: only days up to today.
  const today = dayIndex(now);
  const upToToday = (days: number[]) => Array.from({ length: 7 }, (_, d) => d <= today && days.includes(d));
  add(0, leo.id, setA, {
    'a-dishwasher': upToToday([0, 1, 2, 3, 4, 5]),
    'a-trash': upToToday([0, 2, 4]),
    'a-plants': upToToday([1]),
    'a-mop': upToToday([2, 5]),
    'a-table': upToToday([0, 3]),
  });
  add(0, maya.id, setB, {
    'b-laundry': upToToday([0, 1, 3, 4, 5]),
    'b-pet': upToToday([0, 1, 2, 3, 4, 5, 6]),
    'b-vacuum': upToToday([1]),
    'b-dust': upToToday([2]),
    'b-bathroom': upToToday([4]),
  });

  return { settings, weeks };
}

/** Each task ticked as often as full points need, spread over the week; `times` overrides the number per task. */
function ticks(tasks: Task[], times: Record<string, number> = {}): WeekRecord['checks'] {
  return Object.fromEntries(
    tasks.map((t, i) => {
      const n = times[t.id] ?? required(t);
      const days = Array<boolean>(7).fill(false);
      for (let k = 0; k < n; k++) days[(i + Math.floor((k * 7) / n)) % 7] = true;
      return [t.id, days];
    }),
  );
}
