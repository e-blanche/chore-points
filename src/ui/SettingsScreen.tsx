import { useMemo, useState } from 'react';
import { useHoldReload } from '../autoUpdate';
import { isDemo, store } from '../data';
import { CHILD_COLORS } from '../domain/defaults';
import type { ChoreSet, Settings, Task } from '../domain/types';
import { AS_NEEDED, formatMoney, hashPin, timesLabel, maxPoints, newId, setIdFor, weekIdOf } from '../domain/week';

interface Props {
  familyId: string;
  settings: Settings;
  now: Date;
}

const FREQUENCIES = [AS_NEEDED, 1, 2, 3, 4, 5, 6, 7];

export function SettingsScreen({ familyId, settings, now }: Props) {
  useHoldReload();
  const currentWeek = weekIdOf(now);
  const initialAssignment = useMemo(
    () => Object.fromEntries(settings.children.map((c) => [c.id, setIdFor(settings, c.id, currentWeek) ?? ''])),
    [settings, currentWeek],
  );
  const [draft, setDraft] = useState<Settings>(() => structuredClone(settings));
  const [assignment, setAssignment] = useState<Record<string, string>>(initialAssignment);
  const [pin, setPin] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const update = (fn: (d: Settings) => void) => {
    setDraft((d) => {
      const next = structuredClone(d);
      fn(next);
      return next;
    });
    setSaved(false);
  };
  const updateSet = (setId: string, fn: (s: ChoreSet) => void) =>
    update((d) => {
      const s = d.sets.find((x) => x.id === setId);
      if (s) fn(s);
    });
  const updateTask = (setId: string, taskId: string, fn: (t: Task) => void) =>
    updateSet(setId, (s) => {
      const t = s.tasks.find((x) => x.id === taskId);
      if (t) fn(t);
    });

  const save = async () => {
    setError('');
    if (draft.children.some((c) => !c.name.trim())) return setError('Every child needs a name.');
    if (draft.sets.some((s) => !s.name.trim() || s.tasks.some((t) => !t.name.trim())))
      return setError('Every set and task needs a name.');
    if (!(draft.moneyPerPoint >= 0)) return setError('Money per point must be a number.');
    if (pin && pin.length < 4) return setError('The PIN needs at least 4 digits.');
    const next: Settings = {
      ...draft,
      currency: draft.currency.trim().toUpperCase() || 'PLN',
      parentPinHash: pin ? await hashPin(pin) : draft.parentPinHash,
      rotation: {
        ...draft.rotation,
        anchorWeekId: currentWeek,
        anchorAssignment: Object.fromEntries(
          draft.children.map((c) => [c.id, assignment[c.id] || draft.sets[0]?.id || '']),
        ),
      },
    };
    await store.saveSettings(familyId, next);
    setPin('');
    setSaved(true);
  };

  return (
    <div className="settings">
      <section className="card">
        <h3>Money</h3>
        <label className="field">
          <span>Family name</span>
          <input value={draft.familyName} onChange={(e) => update((d) => void (d.familyName = e.target.value))} />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Money per point</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={0.5}
              value={draft.moneyPerPoint}
              onChange={(e) => update((d) => void (d.moneyPerPoint = Number(e.target.value)))}
            />
          </label>
          <label className="field">
            <span>Currency</span>
            <input value={draft.currency} maxLength={3} onChange={(e) => update((d) => void (d.currency = e.target.value))} />
          </label>
        </div>
        <label className="field">
          <span>"Send to parent" opens on Sunday from</span>
          <select
            value={draft.submitFromHour}
            onChange={(e) => update((d) => void (d.submitFromHour = Number(e.target.value)))}
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="card">
        <h3>Children</h3>
        {draft.children.map((c) => (
          <div key={c.id} className="child-row">
            <input
              aria-label="Child name"
              value={c.name}
              onChange={(e) => update((d) => void (d.children.find((x) => x.id === c.id)!.name = e.target.value))}
            />
            <select
              aria-label={`Set for ${c.name} this week`}
              value={assignment[c.id] ?? ''}
              onChange={(e) => {
                setAssignment((a) => ({ ...a, [c.id]: e.target.value }));
                setSaved(false);
              }}
            >
              {draft.sets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="color"
              aria-label="Colour"
              value={c.color}
              onChange={(e) => update((d) => void (d.children.find((x) => x.id === c.id)!.color = e.target.value))}
            />
            <button
              className="icon-btn"
              aria-label={`Remove ${c.name}`}
              onClick={() => update((d) => void (d.children = d.children.filter((x) => x.id !== c.id)))}
            >
              🗑
            </button>
          </div>
        ))}
        <p className="hint">Each child keeps this set every week (unless swapping is turned on below).</p>
        <button
          className="btn ghost small"
          onClick={() => {
            const id = newId('c');
            update((d) => {
              d.children.push({ id, name: '', color: CHILD_COLORS[d.children.length % CHILD_COLORS.length] });
            });
            setAssignment((a) => ({ ...a, [id]: draft.sets[0]?.id ?? '' }));
          }}
        >
          + Add child
        </button>
        <label className="check">
          <input
            type="checkbox"
            checked={draft.rotation.enabled}
            onChange={(e) => update((d) => void (d.rotation.enabled = e.target.checked))}
          />
          Swap sets every week (off = each child keeps their set)
        </label>
      </section>

      {draft.sets.map((s) => (
        <section key={s.id} className="card">
          <div className="set-head">
            <input
              className="set-name"
              aria-label="Set name"
              value={s.name}
              onChange={(e) => updateSet(s.id, (x) => void (x.name = e.target.value))}
            />
            <span className="sub">
              max {maxPoints(s.tasks)} pts = {formatMoney(maxPoints(s.tasks) * draft.moneyPerPoint, draft.currency || 'PLN')}
            </span>
          </div>
          <input
            aria-label="Set description"
            placeholder="Description, e.g. Kitchen + plants"
            value={s.subtitle ?? ''}
            onChange={(e) => updateSet(s.id, (x) => void (x.subtitle = e.target.value))}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={s.inRotation}
              onChange={(e) => updateSet(s.id, (x) => void (x.inRotation = e.target.checked))}
            />
            In rotation
          </label>
          <ul className="edit-tasks">
            {s.tasks.map((t) => (
              <li key={t.id}>
                <input
                  aria-label="Task name"
                  placeholder="Task"
                  value={t.name}
                  onChange={(e) => updateTask(s.id, t.id, (x) => void (x.name = e.target.value))}
                />
                <input
                  aria-label="Task details"
                  placeholder="Details (optional)"
                  value={t.details ?? ''}
                  onChange={(e) => updateTask(s.id, t.id, (x) => void (x.details = e.target.value))}
                />
                <div className="field-row">
                  <label className="field">
                    <span>Points</span>
                    <input
                      type="number"
                      min={0}
                      value={t.points}
                      onChange={(e) => updateTask(s.id, t.id, (x) => void (x.points = Math.max(0, Number(e.target.value))))}
                    />
                  </label>
                  <label className="field">
                    <span>How often</span>
                    <select
                      value={t.timesPerWeek}
                      onChange={(e) =>
                        updateTask(s.id, t.id, (x) => {
                          x.timesPerWeek = Number(e.target.value);
                          delete x.fullPointsAt;
                          if (x.timesPerWeek <= 1) delete x.perTime;
                        })
                      }
                    >
                      {FREQUENCIES.map((n) => (
                        <option key={n} value={n}>
                          {timesLabel(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {t.timesPerWeek > 1 && (
                    <label className="field">
                      <span>Full points from</span>
                      <select
                        value={t.fullPointsAt ?? t.timesPerWeek}
                        onChange={(e) =>
                          updateTask(s.id, t.id, (x) => {
                            const n = Number(e.target.value);
                            if (n >= x.timesPerWeek) delete x.fullPointsAt;
                            else x.fullPointsAt = n;
                          })
                        }
                      >
                        {Array.from({ length: t.timesPerWeek }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            {n}×
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    className="icon-btn"
                    aria-label={`Remove ${t.name}`}
                    onClick={() => updateSet(s.id, (x) => void (x.tasks = x.tasks.filter((y) => y.id !== t.id)))}
                  >
                    🗑
                  </button>
                </div>
                {t.timesPerWeek > 1 && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(t.perTime)}
                      onChange={(e) =>
                        updateTask(s.id, t.id, (x) => {
                          if (e.target.checked) x.perTime = true;
                          else delete x.perTime;
                        })
                      }
                    />
                    Count points each time (a part of the points for every tick)
                  </label>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(t.bonus)}
                    onChange={(e) =>
                      updateTask(s.id, t.id, (x) => {
                        if (e.target.checked) x.bonus = true;
                        else delete x.bonus;
                      })
                    }
                  />
                  Extra job (optional, points on top of the maximum)
                </label>
              </li>
            ))}
          </ul>
          <div className="row-gap">
            <button
              className="btn ghost small"
              onClick={() =>
                updateSet(s.id, (x) => void x.tasks.push({ id: newId('t'), name: '', points: 1, timesPerWeek: 1 }))
              }
            >
              + Add task
            </button>
            <button
              className="btn ghost small danger"
              disabled={draft.sets.length <= 1 || Object.values(assignment).includes(s.id)}
              title="A set that a child has this week can't be removed"
              onClick={() => update((d) => void (d.sets = d.sets.filter((x) => x.id !== s.id)))}
            >
              Remove set
            </button>
          </div>
        </section>
      ))}
      <button
        className="btn ghost block"
        onClick={() =>
          update((d) =>
            void d.sets.push({
              id: newId('set'),
              name: `Set ${String.fromCharCode(65 + d.sets.length)}`,
              inRotation: false,
              tasks: [],
            }),
          )
        }
      >
        + Add set
      </button>

      <section className="card">
        <h3>Parent PIN</h3>
        <input
          type="password"
          inputMode="numeric"
          placeholder="New PIN (leave empty to keep)"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ''));
            setSaved(false);
          }}
        />
      </section>

      <div className="save-bar">
        {error && <p className="error">{error}</p>}
        <button className="btn primary block big" onClick={() => void save()}>
          {saved ? 'Saved ✓' : 'Save settings'}
        </button>
        <p className="hint">Changes to tasks apply to weeks that haven't been sent yet.</p>
      </div>

      {!isDemo && (
        <section className="card">
          <h3>This device</h3>
          <p className="sub">
            {store.mode === 'demo'
              ? 'Demo mode: data is stored only on this device.'
              : 'Signed in to the family account. Every phone uses the same account.'}
          </p>
          <button className="btn ghost small danger" onClick={() => void store.signOut()}>
            Sign out of the family account
          </button>
        </section>
      )}
    </div>
  );
}
