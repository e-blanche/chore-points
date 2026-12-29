import { describe, expect, it } from 'vitest';
import { migrateSettings } from '../domain/defaults';
import { canSubmit, canTickDay, countedWeeks, hashPin, weekIdOf } from '../domain/week';
import { DEMO_PIN, DEMO_PIN_HASH, demoData } from './demo';

const monday = new Date(2027, 0, 4, 9);
const sunday = new Date(2027, 0, 10, 20);

describe('demo data', () => {
  it('opens with the PIN shown to visitors', async () => {
    expect(await hashPin(DEMO_PIN)).toBe(DEMO_PIN_HASH);
  });

  it.each([monday, sunday])('has something to send, approve and pay on %s', (now) => {
    const { settings, weeks } = demoData(now);
    const list = Object.values(weeks);
    expect(migrateSettings(settings)).toBeNull();
    expect(countedWeeks(list, settings)).toHaveLength(list.length);
    expect(list.some((w) => w.status === 'open' && w.weekId < weekIdOf(now) && canSubmit(w.weekId, now, 18))).toBe(true);
    expect(list.some((w) => w.status === 'submitted')).toBe(true);
    expect(list.some((w) => w.status === 'approved' && !w.paid)).toBe(true);
    expect(list.some((w) => w.paid)).toBe(true);
  });

  it.each([monday, sunday])('never ticks a future day on %s', (now) => {
    for (const w of Object.values(demoData(now).weeks))
      for (const days of Object.values(w.checks))
        days.forEach((on, d) => on && expect(canTickDay(w.weekId, d, now)).toBe(true));
  });
});
