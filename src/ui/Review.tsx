import { useState } from 'react';
import { useHoldReload } from '../autoUpdate';
import { store } from '../data';
import type { Child, Settings, WeekRecord } from '../domain/types';
import {
  allComplete,
  AS_NEEDED,
  DAY_LABELS,
  doneCount,
  formatMoney,
  isTaskComplete,
  maxPoints,
  required,
  roundMoney,
  setForRecord,
  tasksFor,
  weekLabel,
} from '../domain/week';

interface Props {
  familyId: string;
  settings: Settings;
  rec: WeekRecord;
  child: Child;
  onClose: () => void;
}

/** Parent decides the points for one child's week, task by task. */
export function Review({ familyId, settings, rec, child, onClose }: Props) {
  useHoldReload();
  const set = setForRecord(settings, child.id, rec.weekId, rec);
  const tasks = rec.tasksSnapshot ?? tasksFor(rec, set);
  const complete = allComplete(rec, tasks);
  const [points, setPoints] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      tasks.map((t) => [t.id, rec.approvedTaskPoints?.[t.id] ?? (isTaskComplete(rec, t) ? t.points : 0)]),
    ),
  );
  const [note, setNote] = useState(rec.parentNote ?? '');
  const [busy, setBusy] = useState(false);

  const total = tasks.reduce((s, t) => s + (points[t.id] ?? 0), 0);
  const money = roundMoney(total * settings.moneyPerPoint);

  const approve = async () => {
    setBusy(true);
    await store.patchWeek(familyId, {
      id: rec.id,
      status: 'approved',
      tasksSnapshot: tasks,
      approvedTaskPoints: points,
      approvedPoints: total,
      approvedMoney: money,
      approvedAt: Date.now(),
      parentNote: note.trim(),
    });
    onClose();
  };

  const sendBack = async () => {
    setBusy(true);
    await store.patchWeek(familyId, { id: rec.id, status: 'open', parentNote: note.trim() });
    onClose();
  };

  return (
    <div className="panel" style={{ ['--accent' as string]: child.color }}>
      <header className="topbar">
        <button className="btn ghost small" onClick={onClose}>
          ← Back
        </button>
        <div className="topbar-title">
          {child.name} · {weekLabel(rec.weekId)}
        </div>
      </header>

      <div className={`notice ${complete ? 'ok' : 'warn'}`}>
        {complete
          ? 'All tasks done. Check and approve.'
          : 'Not every task is fully done. Set the points for each task below.'}
      </div>
      <p className="sub">
        {set?.name ?? rec.setId}
        {set?.subtitle ? ` · ${set.subtitle}` : ''} · calculated by the app: {rec.autoPoints ?? '—'} / {maxPoints(tasks)} pts
      </p>

      <ul className="review-list">
        {tasks.map((t) => {
          const done = doneCount(rec, t.id);
          const need = required(t);
          const days = rec.checks?.[t.id] ?? [];
          const value = points[t.id] ?? 0;
          const change = (v: number) => setPoints((p) => ({ ...p, [t.id]: Math.max(0, Math.min(t.points, v)) }));
          return (
            <li key={t.id} className={`review-item ${done >= need ? 'complete' : ''}`}>
              <div className="review-top">
                <div>
                  <div className="task-name">{t.name}</div>
                  <div className="task-meta">
                    {t.bonus && 'Extra job · '}
                    {t.timesPerWeek === AS_NEEDED ? `Done ${done}× (as needed)` : `Done ${done} of ${need}`} ·{' '}
                    {t.points === 0 ? 'required, no points' : `max ${t.points} pts`}
                  </div>
                </div>
                {t.points === 0 ? (
                  <span className={`badge ${done >= need ? 'approved' : 'submitted'}`}>
                    {done >= need ? 'Done' : 'Not done'}
                  </span>
                ) : (
                <div className="stepper">
                  <button className="icon-btn" onClick={() => change(value - 1)} aria-label={`Less for ${t.name}`}>
                    −
                  </button>
                  <span className="stepper-value">{value}</span>
                  <button className="icon-btn" onClick={() => change(value + 1)} aria-label={`More for ${t.name}`}>
                    +
                  </button>
                </div>
                )}
              </div>
              <div className="mini-days">
                {DAY_LABELS.map((d, i) => (
                  <span key={d} className={`mini-day ${days[i] ? 'on' : ''}`}>
                    {d[0]}
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <label className="field">
        <span>Note for {child.name} (optional)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </label>

      <div className="review-total">
        <div>
          <div className="hero-points">
            {total}
            <span> / {maxPoints(tasks)} pts</span>
          </div>
          <div className="sub">= {formatMoney(money, settings.currency)}</div>
        </div>
        <button className="btn primary big" disabled={busy} onClick={() => void approve()}>
          Approve
        </button>
      </div>
      {rec.status !== 'approved' && (
        <button className="btn ghost block" disabled={busy} onClick={() => void sendBack()}>
          Send back to {child.name} to fix
        </button>
      )}
    </div>
  );
}
