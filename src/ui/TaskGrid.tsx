import type { Task, WeekRecord } from '../domain/types';
import { canTickDay, DAY_LABELS, dayIndex, doneCount, frequencyLabel, isTaskComplete, required, taskPoints, weekIdOf } from '../domain/week';

interface Props {
  tasks: Task[];
  rec?: WeekRecord;
  weekId: string;
  now: Date;
  color: string;
  /** Omit for a read-only grid. */
  onToggle?: (taskId: string, day: number) => void;
}

/** The weekly card: one row per task, one tick per day (like the paper version). */
export function TaskGrid({ tasks, rec, weekId, now, color, onToggle }: Props) {
  const isCurrentWeek = weekIdOf(now) === weekId;
  const today = dayIndex(now);
  return (
    <ul className="task-list">
      {tasks.map((task) => {
        const done = doneCount(rec, task.id);
        const need = required(task);
        const complete = isTaskComplete(rec, task);
        const earned = taskPoints(rec, task);
        const partial = task.perTime && earned > 0 && earned < task.points;
        const days = rec?.checks?.[task.id] ?? [];
        return (
          <li key={task.id} className={`task ${complete ? 'complete' : ''}`}>
            <div className="task-head">
              <div>
                <div className="task-name">{task.name}</div>
                {task.details && <div className="task-details">{task.details}</div>}
                <div className="task-meta">
                  {task.bonus && 'Extra job · '}
                  {frequencyLabel(task)} ·{' '}
                  <b>
                    {task.points === 0
                      ? 'required, no points'
                      : `${partial ? `${earned} of ` : ''}${task.points} ${task.points === 1 ? 'pt' : 'pts'}`}
                  </b>
                  {task.perTime && ', counted each time'}
                </div>
              </div>
              <div className={`task-count ${complete ? 'ok' : ''}`} style={complete ? { background: color } : undefined}>
                {complete ? '✓' : `${Math.min(done, need)}/${need}`}
              </div>
            </div>
            <div className="days">
              {DAY_LABELS.map((label, day) => {
                const checked = Boolean(days[day]);
                const enabled = Boolean(onToggle) && canTickDay(weekId, day, now);
                return (
                  <button
                    key={day}
                    type="button"
                    className={`day ${checked ? 'on' : ''} ${isCurrentWeek && day === today ? 'today' : ''}`}
                    style={checked ? { background: color, borderColor: color } : undefined}
                    disabled={!enabled}
                    aria-pressed={checked}
                    aria-label={`${task.name}, ${label}`}
                    onClick={() => onToggle?.(task.id, day)}
                  >
                    <span className="day-label">{label}</span>
                    <span className="day-mark">{checked ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
