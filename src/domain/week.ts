import type { ChoreSet, Settings, Task, WeekRecord } from './types';

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date -> YYYY-MM-DD. */
export function toDateId(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateId(id: string): Date {
  const [y, m, d] = id.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 0 = Monday ... 6 = Sunday. */
export function dayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

/** Week id = the Monday of that week (local time), YYYY-MM-DD. */
export function weekIdOf(d: Date): string {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dayIndex(d));
  return toDateId(monday);
}

export function addWeeks(weekId: string, n: number): string {
  const d = fromDateId(weekId);
  d.setDate(d.getDate() + 7 * n);
  return toDateId(d);
}

/** Whole weeks from a to b (b - a). Uses calendar days so DST changes don't matter. */
export function weeksBetween(a: string, b: string): number {
  const ua = Date.UTC(...(a.split('-').map(Number) as [number, number, number]));
  const ub = Date.UTC(...(b.split('-').map(Number) as [number, number, number]));
  return Math.round((ub - ua) / (7 * 86400000));
}

export function weekLabel(weekId: string): string {
  const start = fromDateId(weekId);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function recordId(weekId: string, childId: string) {
  return `${weekId}_${childId}`;
}

/** `timesPerWeek` value for chores done "as needed" (e.g. the trash): ticked each time, done once ticked at least once. */
export const AS_NEEDED = 0;

/** Times a task must be ticked to count as fully done (never more than 7). */
export function required(task: Task): number {
  const times = Math.max(1, Math.min(7, Math.round(task.timesPerWeek)));
  const enough = task.fullPointsAt ? Math.round(task.fullPointsAt) : times;
  return Math.max(1, Math.min(times, enough));
}

export function timesLabel(n: number): string {
  return n === AS_NEEDED ? 'As needed' : n >= 7 ? 'Every day' : `${n}× a week`;
}

export function frequencyLabel(task: Task): string {
  const base = timesLabel(task.timesPerWeek);
  const need = required(task);
  const times = Math.max(1, Math.min(7, Math.round(task.timesPerWeek)));
  return task.timesPerWeek !== AS_NEEDED && need < times ? `${base} (${need} = full points)` : base;
}

export function doneCount(rec: Pick<WeekRecord, 'checks'> | undefined, taskId: string): number {
  return (rec?.checks?.[taskId] ?? []).filter(Boolean).length;
}

export function isTaskComplete(rec: Pick<WeekRecord, 'checks'> | undefined, task: Task): boolean {
  return doneCount(rec, task.id) >= required(task);
}

/** Points the ticks earn: all when fully done; before that nothing, or a share (rounded down) for per-time tasks. */
export function autoTaskPoints(rec: Pick<WeekRecord, 'checks'> | undefined, task: Task): number {
  if (isTaskComplete(rec, task)) return task.points;
  return task.perTime ? Math.floor((task.points * doneCount(rec, task.id)) / required(task)) : 0;
}

/** Points the ticks of a whole week earn. */
export function autoPoints(rec: Pick<WeekRecord, 'checks'> | undefined, tasks: Task[]): number {
  return tasks.reduce((sum, t) => sum + autoTaskPoints(rec, t), 0);
}

/** Points for the whole set. Extra jobs come on top, so they don't raise the maximum. */
export function maxPoints(tasks: Task[]): number {
  return tasks.reduce((sum, t) => sum + (t.bonus ? 0 : t.points), 0);
}

type Scored = Pick<WeekRecord, 'checks'> & Partial<Pick<WeekRecord, 'status' | 'approvedTaskPoints'>>;

/** Points a week got from extra jobs: the parent's decision once approved, before that the ticks. */
export function extraPoints(rec: Scored | undefined, tasks: Task[]): number {
  return tasks.reduce((sum, t) => sum + (t.bonus ? taskPoints(rec, t) : 0), 0);
}

/** What a week's points are out of: the set's maximum plus the extra jobs that were done. */
export function weekMaxPoints(rec: Scored | undefined, tasks: Task[]): number {
  return tasks.reduce((sum, t) => sum + (t.bonus && taskPoints(rec, t) > 0 ? t.points : 0), maxPoints(tasks));
}

/** A task's points: the parent's decision once approved, before that the ticks. */
export function taskPoints(rec: Scored | undefined, task: Task): number {
  if (rec?.status === 'approved') return rec.approvedTaskPoints?.[task.id] ?? 0;
  return autoTaskPoints(rec, task);
}

/** Every chore of the set is done. Extra jobs are optional. */
export function allComplete(rec: Pick<WeekRecord, 'checks'> | undefined, tasks: Task[]): boolean {
  return tasks.every((t) => t.bonus || isTaskComplete(rec, t));
}

/**
 * Which set a child has in a given week.
 * Children whose anchor set is in rotation move one step through the rotation sets each week
 * (with two children and sets A/B they simply swap). Others always keep their set.
 */
export function setIdFor(settings: Settings, childId: string, weekId: string): string | undefined {
  const { rotation, sets } = settings;
  const anchorSet = rotation.anchorAssignment[childId];
  if (!anchorSet) return undefined;
  const rotationSets = sets.filter((s) => s.inRotation).map((s) => s.id);
  const base = rotationSets.indexOf(anchorSet);
  if (!rotation.enabled || base === -1 || rotationSets.length === 0) return anchorSet;
  const offset = weeksBetween(rotation.anchorWeekId, weekId);
  const n = rotationSets.length;
  return rotationSets[(((base + offset) % n) + n) % n];
}

/** The set for a record: the stored one if the card exists, otherwise from the rotation. */
export function setForRecord(
  settings: Settings,
  childId: string,
  weekId: string,
  rec?: WeekRecord,
): ChoreSet | undefined {
  const id = rec?.setId ?? setIdFor(settings, childId, weekId);
  return settings.sets.find((s) => s.id === id);
}

/** Tasks to show: frozen snapshot once sent, otherwise the set's current tasks. */
export function tasksFor(rec: WeekRecord | undefined, set?: ChoreSet): Task[] {
  if (rec?.tasksSnapshot && rec.status !== 'open') return rec.tasksSnapshot;
  return set?.tasks ?? [];
}

/** "Send to parent" is available on Sunday from `submitFromHour`, or any time after the week ended. */
export function canSubmit(weekId: string, now: Date, submitFromHour: number): boolean {
  const current = weekIdOf(now);
  if (weeksBetween(current, weekId) < 0) return true; // a past week
  if (weekId !== current) return false; // a future week
  return dayIndex(now) === 6 && now.getHours() >= submitFromHour;
}

/** A day cell can be ticked if it isn't in the future. */
export function canTickDay(weekId: string, day: number, now: Date): boolean {
  const d = fromDateId(weekId);
  d.setDate(d.getDate() + day);
  return toDateId(d) <= toDateId(now);
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function roundMoney(n: number) {
  return Math.round(n * 100) / 100;
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`chore-points:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Leaves out weeks from before the family started using the app. */
export function countedWeeks(records: WeekRecord[], settings: Pick<Settings, 'firstWeekId'>): WeekRecord[] {
  const first = settings.firstWeekId;
  return first ? records.filter((r) => r.weekId >= first) : records;
}

/** Totals over approved cards for one child. */
export function childTotals(records: WeekRecord[], childId: string) {
  const approved = records.filter((r) => r.childId === childId && r.status === 'approved');
  const points = approved.reduce((s, r) => s + (r.approvedPoints ?? 0), 0);
  const money = roundMoney(approved.reduce((s, r) => s + (r.approvedMoney ?? 0), 0));
  const owed = roundMoney(approved.filter((r) => !r.paid).reduce((s, r) => s + (r.approvedMoney ?? 0), 0));
  return { points, money, owed, weeks: approved.length };
}

export function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}
