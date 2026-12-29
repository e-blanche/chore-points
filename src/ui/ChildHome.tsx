import { useMemo, useState } from 'react';
import { store } from '../data';
import type { Child, Settings, WeekRecord } from '../domain/types';
import {
  allComplete,
  autoPoints,
  canSubmit,
  childTotals,
  extraPoints,
  formatMoney,
  recordId,
  roundMoney,
  setForRecord,
  tasksFor,
  weekIdOf,
  weekLabel,
  weekMaxPoints,
  weeksBetween,
} from '../domain/week';
import { extraNote, Modal, ProgressBar, StatusBadge } from './common';
import { TaskGrid } from './TaskGrid';

interface Props {
  familyId: string;
  settings: Settings;
  weeks: WeekRecord[];
  child: Child;
  now: Date;
  onSwitchProfile: () => void;
}

export function ChildHome({ familyId, settings, weeks, child, now, onSwitchProfile }: Props) {
  const currentWeek = weekIdOf(now);
  const [weekId, setWeekId] = useState(currentWeek);
  const [confirming, setConfirming] = useState(false);

  const mine = useMemo(
    () => weeks.filter((w) => w.childId === child.id).sort((a, b) => b.weekId.localeCompare(a.weekId)),
    [weeks, child.id],
  );
  const rec = mine.find((w) => w.weekId === weekId);
  const set = setForRecord(settings, child.id, weekId, rec);
  const tasks = tasksFor(rec, set);
  const status = rec?.status ?? 'open';
  const live = autoPoints(rec, tasks);
  const max = weekMaxPoints(rec, tasks);
  const extra = extraNote(extraPoints(rec, tasks));
  const totals = childTotals(weeks, child.id);
  const unsentPast = mine.filter((w) => w.status === 'open' && weeksBetween(currentWeek, w.weekId) < 0);

  const toggle = (taskId: string, day: number) => {
    if (status !== 'open' || !set) return;
    const days = [...(rec?.checks?.[taskId] ?? Array(7).fill(false))];
    while (days.length < 7) days.push(false);
    days[day] = !days[day];
    void store.patchWeek(familyId, {
      id: recordId(weekId, child.id),
      weekId,
      childId: child.id,
      setId: set.id,
      status: 'open',
      checks: { [taskId]: days },
    });
  };

  const submit = async () => {
    if (!set) return;
    await store.patchWeek(familyId, {
      id: recordId(weekId, child.id),
      weekId,
      childId: child.id,
      setId: set.id,
      checks: rec?.checks ?? {},
      status: 'submitted',
      submittedAt: Date.now(),
      tasksSnapshot: tasks,
      autoPoints: live,
    });
    setConfirming(false);
  };

  const submittable = status === 'open' && canSubmit(weekId, now, settings.submitFromHour);

  return (
    <div className="screen" style={{ ['--accent' as string]: child.color }}>
      <header className="topbar">
        <div>
          <div className="hello">Hi, {child.name}!</div>
          <div className="sub">{set ? `${set.name}${set.subtitle ? ` · ${set.subtitle}` : ''}` : 'No chores set'}</div>
        </div>
        <button className="btn ghost small" onClick={onSwitchProfile}>
          Switch
        </button>
      </header>

      <section className="hero">
        <div className="hero-row">
          <div>
            <div className="hero-label">{weekId === currentWeek ? 'This week' : weekLabel(weekId)}</div>
            <div className="hero-points">
              {status === 'approved' ? rec?.approvedPoints : live}
              <span> / {max} pts</span>
            </div>
            {extra && <div className="hero-extra">{extra}</div>}
            <div className="hero-money">
              {status === 'approved'
                ? `${formatMoney(rec?.approvedMoney ?? 0, settings.currency)} approved`
                : `≈ ${formatMoney(roundMoney(live * settings.moneyPerPoint), settings.currency)}`}
            </div>
          </div>
          <StatusBadge status={status} />
        </div>
        <ProgressBar value={status === 'approved' ? (rec?.approvedPoints ?? 0) : live} max={max} color="#fff" />
        <div className="hero-foot">
          Points count when a task is fully done for the week.
          {tasks.some((t) => t.perTime) && ' Tasks "counted each time" give points for every tick.'}
        </div>
      </section>

      <section className="stats">
        <div className="stat">
          <div className="stat-value">{totals.points}</div>
          <div className="stat-label">Approved points</div>
        </div>
        <div className="stat">
          <div className="stat-value">{formatMoney(totals.money, settings.currency)}</div>
          <div className="stat-label">Earned in total</div>
        </div>
        <div className="stat">
          <div className="stat-value">{formatMoney(totals.owed, settings.currency)}</div>
          <div className="stat-label">To be paid</div>
        </div>
      </section>

      {weekId === currentWeek && unsentPast.length > 0 && (
        <button className="notice warn" onClick={() => setWeekId(unsentPast[0].weekId)}>
          You haven't sent {weekLabel(unsentPast[0].weekId)} yet. Tap to open it.
        </button>
      )}
      {weekId !== currentWeek && (
        <button className="notice" onClick={() => setWeekId(currentWeek)}>
          ← Back to this week
        </button>
      )}

      {rec?.parentNote && status !== 'submitted' && (
        <div className="notice info">
          <b>Note from parent:</b> {rec.parentNote}
        </div>
      )}

      <TaskGrid
        tasks={tasks}
        rec={rec}
        weekId={weekId}
        now={now}
        color={child.color}
        onToggle={status === 'open' ? toggle : undefined}
      />

      <div className="send-area">
        {status === 'open' && (
          <>
            <button className="btn primary block big" disabled={!submittable} onClick={() => setConfirming(true)}>
              Send to parent
            </button>
            {!submittable && (
              <p className="hint">
                You can send your week on Sunday from {String(settings.submitFromHour).padStart(2, '0')}:00.
              </p>
            )}
          </>
        )}
        {status === 'submitted' && <p className="hint">Sent! Waiting for your parent to check it.</p>}
        {status === 'approved' && (
          <p className="hint">
            Approved: {rec?.approvedPoints} pts = {formatMoney(rec?.approvedMoney ?? 0, settings.currency)}
            {rec?.paid ? ' · paid ✓' : ''}
          </p>
        )}
      </div>

      {mine.length > 0 && (
        <section className="history">
          <h3>Past weeks</h3>
          <ul>
            {mine
              .filter((w) => w.weekId !== weekId)
              .map((w) => (
                <li key={w.id}>
                  <button className="history-row" onClick={() => setWeekId(w.weekId)}>
                    <span>{weekLabel(w.weekId)}</span>
                    <span className="history-right">
                      {w.status === 'approved' && (
                        <b>
                          {w.approvedPoints} pts · {formatMoney(w.approvedMoney ?? 0, settings.currency)}
                          {w.paid ? ' · paid' : ''}
                        </b>
                      )}
                      <StatusBadge status={w.status} />
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {confirming && (
        <Modal title="Send to parent?" onClose={() => setConfirming(false)}>
          <p>
            You've earned <b>{live}</b> of {max} points this week.
            {!allComplete(rec, tasks) && ' Some tasks are not fully done, so your parent will decide on the points.'}
          </p>
          <p className="hint">After sending you can't change the ticks.</p>
          <button className="btn primary block" onClick={() => void submit()}>
            Send
          </button>
        </Modal>
      )}
    </div>
  );
}
